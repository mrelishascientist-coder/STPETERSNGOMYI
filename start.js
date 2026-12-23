import { createClient } from "@supabase/supabase-js";

const env = process.env;
const BASE =
  env.MPESA_ENV === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

// 0712..., 0112..., +254712... -> 254XXXXXXXXX
const normalisePhone = value => {
  const match = String(value ?? "")
    .replace(/[\s-]/g, "")
    .match(/^(?:\+?254|0)([17]\d{8})$/);
  return match ? `254${match[1]}` : null;
};

// Daraja expects East Africa Time as YYYYMMDDHHmmss.
const timestamp = () =>
  new Date(Date.now() + 3 * 3600 * 1000).toISOString().replace(/\D/g, "").slice(0, 14);

async function sendPrompt({ amount, phone, callbackUrl }) {
  const auth = Buffer.from(`${env.MPESA_CONSUMER_KEY}:${env.MPESA_CONSUMER_SECRET}`).toString("base64");
  const tokenResponse = await fetch(`${BASE}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` }
  });
  if (!tokenResponse.ok) throw new Error(`M-Pesa login failed (${tokenResponse.status})`);
  const { access_token } = await tokenResponse.json();

  const time = timestamp();
  const till = env.MPESA_TILL_NUMBER; // set only for Buy Goods (Till)

  const response = await fetch(`${BASE}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: env.MPESA_SHORTCODE,
      Password: Buffer.from(env.MPESA_SHORTCODE + env.MPESA_PASSKEY + time).toString("base64"),
      Timestamp: time,
      TransactionType: till ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline",
      Amount: amount,
      PartyA: phone,
      PartyB: till || env.MPESA_SHORTCODE,
      PhoneNumber: phone,
      CallBackURL: callbackUrl,
      AccountReference: "SchoolFees",
      TransactionDesc: "School fees"
    })
  });

  const data = await response.json();
  if (data.ResponseCode !== "0") {
    throw new Error(data.errorMessage || data.ResponseDescription || "M-Pesa rejected the request");
  }
  return data.CheckoutRequestID;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false }
    });

    const token = req.headers.authorization?.replace("Bearer ", "");
    const { data: auth } = await db.auth.getUser(token);
    if (!token || !auth?.user) return res.status(401).json({ error: "Please sign in again." });

    const { data: student } = await db
      .from("students")
      .select("id")
      .eq("auth_user_id", auth.user.id)
      .eq("school_id", env.SCHOOL_ID)
      .maybeSingle();
    if (!student) return res.status(403).json({ error: "Only students can pay here." });

    const { accountId, amount, phone } = req.body || {};
    const msisdn = normalisePhone(phone);
    if (!msisdn) return res.status(400).json({ error: "Enter a valid Safaricom number." });

    // Never trust the browser: check ownership and balance here.
    const { data: account } = await db
      .from("student_fee_accounts")
      .select("id, total_due")
      .eq("id", accountId)
      .eq("student_id", student.id)
      .eq("school_id", env.SCHOOL_ID)
      .maybeSingle();
    if (!account) return res.status(404).json({ error: "Fee account not found." });

    const { data: payments, error: paymentsError } = await db
      .from("student_fee_payments")
      .select("amount")
      .eq("fee_account_id", account.id);
    if (paymentsError) throw paymentsError;

    const balance =
      Number(account.total_due) - payments.reduce((sum, p) => sum + Number(p.amount), 0);

    if (!Number.isInteger(amount) || amount < 1 || amount > Math.ceil(balance)) {
      return res.status(400).json({ error: "Enter a whole amount up to your balance." });
    }

    // Release prompts that were never answered.
    await db
      .from("mpesa_requests")
      .update({ status: "expired" })
      .eq("fee_account_id", account.id)
      .eq("status", "pending")
      .lt("created_at", new Date(Date.now() - 2 * 60 * 1000).toISOString());

    const { data: request, error: insertError } = await db
      .from("mpesa_requests")
      .insert({
        school_id: env.SCHOOL_ID,
        student_id: student.id,
        fee_account_id: account.id,
        amount,
        phone: msisdn
      })
      .select("id")
      .single();

    if (insertError?.code === "23505") {
      return res.status(409).json({ error: "A payment is already waiting. Try again in 2 minutes." });
    }
    if (insertError) throw insertError;

    try {
      const checkoutId = await sendPrompt({
        amount,
        phone: msisdn,
        callbackUrl: `${env.APP_URL}/api/pay/callback?token=${env.MPESA_CALLBACK_SECRET}&id=${request.id}`
      });
      await db.from("mpesa_requests").update({ checkout_request_id: checkoutId }).eq("id", request.id);
    } catch (error) {
      await db
        .from("mpesa_requests")
        .update({ status: "failed", result_desc: error.message })
        .eq("id", request.id);
      throw error;
    }

    return res.status(200).json({ requestId: request.id });
  } catch (error) {
    console.error("Payment start error:", error);
    return res.status(500).json({ error: "Could not start the payment. Please try again." });
  }
}
