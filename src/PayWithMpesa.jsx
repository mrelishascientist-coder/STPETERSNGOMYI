import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export default function PayWithMpesa({ accountId, balance, defaultPhone, onPaid }) {
  const [phone, setPhone] = useState(defaultPhone || "");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function waitForResult(requestId) {
    for (let attempt = 0; attempt < 30 && mounted.current; attempt += 1) {
      await wait(4000);
      const { data } = await supabase
        .from("mpesa_requests")
        .select("status, result_desc, mpesa_receipt")
        .eq("id", requestId)
        .maybeSingle();

      if (data?.status === "paid") {
        await onPaid();
        return `Payment received. M-Pesa receipt ${data.mpesa_receipt}.`;
      }
      if (data?.status === "failed") return `Payment not completed: ${data.result_desc}`;
    }
    return "No confirmation yet. If M-Pesa sent you a message, refresh shortly. Do not pay twice.";
  }

  async function pay(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("Sending the request to your phone...");

    try {
      const { data } = await supabase.auth.getSession();
      const response = await fetch("/api/pay/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session?.access_token}`
        },
        body: JSON.stringify({ accountId, phone, amount: Number(amount) })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);

      setMessage("Enter your M-Pesa PIN on your phone.");
      setMessage(await waitForResult(body.requestId));
    } catch (error) {
      setMessage(error.message || "Could not start the payment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={pay} style={{ marginTop: 20, display: "grid", gap: 10, maxWidth: 320 }}>
      <h3>Pay with M-Pesa</h3>
      {balance > 0 && (
        <>
          <label>
            Phone number
            <input
              type="tel"
              value={phone}
              onChange={event => setPhone(event.target.value)}
              placeholder="07XX XXX XXX"
              required
              style={{ width: "100%", padding: 10 }}
            />
          </label>
          <label>
            Amount (KSh)
            <input
              type="number"
              min="1"
              max={Math.ceil(balance)}
              step="1"
              value={amount}
              onChange={event => setAmount(event.target.value)}
              required
              style={{ width: "100%", padding: 10 }}
            />
          </label>
          <button type="submit" disabled={busy}>
            {busy ? "Please wait..." : "Pay now"}
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
