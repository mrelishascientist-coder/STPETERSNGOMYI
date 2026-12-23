import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = process.env;

const validToken = value => {
  const given = Buffer.from(String(value ?? ""));
  const expected = Buffer.from(env.MPESA_CALLBACK_SECRET ?? "");
  return expected.length > 0 && given.length === expected.length && timingSafeEqual(given, expected);
};

// Safaricom calls this after the student enters (or cancels) the PIN prompt.
export default async function handler(req, res) {
  if (req.method !== "POST" || !validToken(req.query.token)) return res.status(403).end();

  const result = req.body?.Body?.stkCallback;
  if (!result) return res.status(400).end();

  try {
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false }
    });

    const { data: request, error } = await db
      .from("mpesa_requests")
      .select("id, checkout_request_id, status")
      .eq("id", req.query.id)
      .maybeSingle();
    if (error) throw error;

    const mismatch =
      !request ||
      (request.checkout_request_id && request.checkout_request_id !== result.CheckoutRequestID);
    if (mismatch) return res.status(404).end();

    if (result.ResultCode === 0) {
      const meta = Object.fromEntries(
        result.CallbackMetadata.Item.map(item => [item.Name, item.Value])
      );
      const { error: saveError } = await db.rpc("complete_mpesa_payment", {
        p_request_id: request.id,
        p_receipt: meta.MpesaReceiptNumber,
        p_amount: meta.Amount
      });
      if (saveError) throw saveError;
    } else {
      const { error: saveError } = await db
        .from("mpesa_requests")
        .update({ status: "failed", result_desc: result.ResultDesc })
        .eq("id", request.id)
        .neq("status", "paid");
      if (saveError) throw saveError;
    }

    return res.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error) {
    // Logged in full so a paid transaction can be entered by hand.
    console.error("Payment callback error:", error, JSON.stringify(result));
    return res.status(500).end();
  }
}
