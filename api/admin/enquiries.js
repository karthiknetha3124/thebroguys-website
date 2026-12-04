const { requireAdmin, isSameOrigin } = require("../_lib/admin");
const BASE = () => (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const STATUSES = ["New", "Contacted", "In Discussion", "Converted", "Lost"];

async function supabase(path, options = {}) {
  const base = BASE(), key = KEY();
  if (!base || !key) throw new Error("Supabase is not connected yet. Add SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel.");
  const response = await fetch(base + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const body = await response.text();
  if (!response.ok) {
    let message = "Supabase request failed.";
    try { message = JSON.parse(body).message || JSON.parse(body).hint || message; } catch {}
    throw new Error(message);
  }
  return body ? JSON.parse(body) : [];
}

module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  try {
    if (req.method === "GET") {
      const rows = await supabase("enquiries?select=*&order=created_at.desc&limit=250");
      return res.status(200).json({ enquiries: rows });
    }
    if (req.method === "PATCH") {
      if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
      const { id, status, internal_notes } = req.body || {};
      if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: "A valid enquiry ID is required." });
      const update = {};
      if (status !== undefined) {
        if (!STATUSES.includes(status)) return res.status(400).json({ error: "Invalid enquiry status." });
        update.status = status;
      }
      if (internal_notes !== undefined) {
        if (typeof internal_notes !== "string" || internal_notes.length > 10000) return res.status(400).json({ error: "Notes must be under 10,000 characters." });
        update.internal_notes = internal_notes;
      }
      if (!Object.keys(update).length) return res.status(400).json({ error: "Nothing to update." });
      const rows = await supabase("enquiries?id=eq." + encodeURIComponent(id) + "&select=*", {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(update)
      });
      if (!rows.length) return res.status(404).json({ error: "Enquiry not found." });
      return res.status(200).json({ enquiry: rows[0] });
    }
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Could not load enquiries." });
  }
};
