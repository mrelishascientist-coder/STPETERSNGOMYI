import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

const env = process.env;
const when = t => new Date(t).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" });

// Emails the signed-in student a copy of the phone record they have just confirmed.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const token = (req.headers.authorization || "").replace("Bearer ", "");

  // Uses the student's own session, so row security only returns their records.
  const db = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });

  const { data: auth } = await db.auth.getUser(token);
  if (!auth?.user?.email) return res.status(401).end();

  const { data: log } = await db.from("phone_logs").select("*, students!inner(full_name, admission_number, auth_user_id)")
    .eq("id", req.body?.id).eq("students.auth_user_id", auth.user.id).maybeSingle();

  // Only straight after confirming, so the email cannot be sent again and again later.
  if (!log?.received_at || Date.now() - new Date(log.received_at) > 5 * 60000) return res.status(400).end();

  try {
    const mail = nodemailer.createTransport({ service: "gmail", auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD } });
    await mail.sendMail({
      from: `"St. Peters Ngonyi School" <${env.GMAIL_USER}>`,
      to: auth.user.email,
      subject: `Phone received: ${log.phone_label}`,
      text: [
        "This is your copy of the phone record.", "",
        `Student: ${log.students.full_name} (${log.students.admission_number})`,
        `Phone: ${log.phone_label}`,
        `Purpose: ${log.purpose || ""}`,
        `Given: ${when(log.given_at)}`,
        `You confirmed: ${when(log.received_at)}`,
        `Teacher in charge: ${log.teacher_name || ""}`
      ].join("\n")
    });
    res.status(200).end();
  } catch (error) {
    console.error("Phone receipt email failed:", error);
    res.status(502).end();
  }
}
