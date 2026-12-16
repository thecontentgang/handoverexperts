// Vercel serverless function: forwards booking leads to the managemyleads CRM.
// The CRM key stays server-side in the CRM_CLIENT_KEY env var (set it in Vercel, never with a VITE_ prefix).

const CRM_URL = "https://prod-cb.managemyleads.in/chatbot/rest/v1/WPFormLead";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const key = process.env.CRM_CLIENT_KEY;
  if (!key) {
    console.error("CRM_CLIENT_KEY is not set");
    return res.status(500).json({ ok: false, error: "Server not configured" });
  }

  const { name, mobile, email, service, propertyType } = req.body ?? {};

  // Re-check on the server: browser validation can be skipped by bots.
  const str = (v) => (typeof v === "string" ? v.trim() : "");
  const phone = str(mobile).replace(/\s+/g, "").replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, "");
  if (str(name).length < 2 || !/^[6-9]\d{9}$/.test(phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(email))) {
    return res.status(400).json({ ok: false, error: "Invalid form data" });
  }

  const params = new URLSearchParams({
    client_name: "HrHandoverExpert",
    client_key: key,
    form_id: "booking_form_hoe",
    source: "Website",
  });

  try {
    const crmRes = await fetch(`${CRM_URL}?${params}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // shortcut: field names are a guess, confirm the exact payload format with managemyleads.
      body: JSON.stringify({
        name: str(name),
        mobile: phone,
        email: str(email),
        service: str(service),
        property_type: str(propertyType),
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!crmRes.ok) {
      console.error("CRM rejected lead:", crmRes.status, await crmRes.text());
      return res.status(502).json({ ok: false });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("CRM request failed:", err);
    return res.status(502).json({ ok: false });
  }
}
