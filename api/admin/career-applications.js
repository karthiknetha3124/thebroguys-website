const { requireAdmin } = require("../_lib/admin");
const { getDb } = require("../_lib/db");
module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const sql = getDb();
    const rows = await sql`SELECT id, full_name, email, phone, location, instagram_url, experience, message, resume_filename, resume_content_type, status, internal_notes, created_at, updated_at FROM public.career_applications ORDER BY created_at DESC LIMIT 250`;
    return res.status(200).json({ applications: rows });
  } catch (error) { return res.status(500).json({ error: "Could not load career applications." }); }
};