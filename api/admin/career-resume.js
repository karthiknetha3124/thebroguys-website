const { requireAdmin } = require("../_lib/admin");
const { getDb } = require("../_lib/db");
module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const id = String(req.query?.id || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: "A valid application ID is required." });
  try {
    const sql = getDb();
    const rows = await sql`SELECT resume_filename, resume_content_type, resume_base64 FROM public.career_applications WHERE id = ${id}::uuid LIMIT 1`;
    if (!rows.length) return res.status(404).json({ error: "Resume not found." });
    const file = rows[0];
    const safeName = String(file.resume_filename || "resume").replace(/[^a-zA-Z0-9._-]/g, "_");
    res.setHeader("Content-Type", file.resume_content_type || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(200).send(Buffer.from(file.resume_base64, "base64"));
  } catch (error) { return res.status(500).json({ error: "Could not download the resume." }); }
};