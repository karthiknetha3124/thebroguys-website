const { isSameOrigin } = require("./_lib/admin");
const { getDb } = require("./_lib/db");
const LIMITS = new Map();
function text(value, max) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
  const body = req.body || {};
  if (text(body.website, 200)) return res.status(200).json({ ok: true });
  const name=text(body.name,120), email=text(body.email,254).toLowerCase(), company=text(body.company,160), service=text(body.service,120), project_description=text(body.project_description,5000);
  if (!name || !email || !service) return res.status(400).json({ error: "Please complete your name, email and service." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Please enter a valid email address." });
  const ip=String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const now=Date.now(), recent=(LIMITS.get(ip)||[]).filter(time=>now-time<600000);
  if (recent.length>=8) return res.status(429).json({ error: "Too many submissions. Please try again later." });
  recent.push(now); LIMITS.set(ip,recent);
  try {
    await getDb()`INSERT INTO public.enquiries (name,email,company,service,project_description) VALUES (${name},${email},${company||null},${service},${project_description||null})`;
    return res.status(201).json({ ok:true, message:"Thanks for reaching out. Your message has been received." });
  } catch (error) { console.error("Enquiry submission error:",error.message); return res.status(502).json({ error:"We couldn\'t send your enquiry just now. Please try again." }); }
}
