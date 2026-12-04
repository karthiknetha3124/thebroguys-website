const { isSameOrigin } = require("./_lib/admin");
const BASE = () => (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const LIMITS = new Map();

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });

  const body = req.body || {};
  if (text(body.website, 200)) return res.status(200).json({ ok: true });
  const name = text(body.name, 120);
  const email = text(body.email, 254).toLowerCase();
  const company = text(body.company, 160);
  const service = text(body.service, 120);
  const project_description = text(body.project_description, 5000);

  if (!name || !email || !service) return res.status(400).json({ error: "Please complete your name, email and service." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Please enter a valid email address." });

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const now = Date.now();
  const recent = (LIMITS.get(ip) || []).filter(time => now - time < 10 * 60 * 1000);
  if (recent.length >= 8) return res.status(429).json({ error: "Too many submissions. Please try again later." });
  recent.push(now);
  LIMITS.set(ip, recent);

  const base = BASE(), key = KEY();
  if (!base || !key) return res.status(503).json({ error: "The contact form is temporarily unavailable. Please try again later." });

  try {
    const response = await fetch(base + "/rest/v1/enquiries", {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ name, email, company: company || null, service, project_description: project_description || null })
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error("Enquiry insert failed:", response.status, detail.slice(0, 500));
      return res.status(502).json({ error: "We couldn't send your enquiry just now. Please try again." });
    }
    return res.status(201).json({ ok: true, message: "Thanks for reaching out. Your message has been received." });
  } catch (error) {
    console.error("Enquiry submission error:", error.message);
    return res.status(502).json({ error: "We couldn't send your enquiry just now. Please try again." });
  }
};
