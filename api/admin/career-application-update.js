const { requireAdmin, isSameOrigin } = require("../_lib/admin");
const { getDb } = require("../_lib/db");
const STATUSES = ["New", "Reviewing", "Shortlisted", "Contacted", "Rejected", "Hired"];
module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  if (req.method !== "PATCH") return res.status(405).json({ error: "Method not allowed." });
  if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
  const { id, status, internal_notes } = req.body || {};
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: "A valid application ID is required." });
  if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ error: "Invalid application status." });
  if (internal_notes !== undefined && (typeof internal_notes !== "string" || internal_notes.length > 10000)) return res.status(400).json({ error: "Notes must be under 10,000 characters." });
  if (status === undefined && internal_notes === undefined) return res.status(400).json({ error: "Nothing to update." });
  try {
    const sql = getDb();
    const rows = await sql`UPDATE public.career_applications SET status = COALESCE(${status === undefined ? null : status}, status), internal_notes = COALESCE(${internal_notes === undefined ? null : internal_notes}, internal_notes), updated_at = NOW() WHERE id = ${id}::uuid RETURNING id, status, internal_notes, updated_at`;
    if (!rows.length) return res.status(404).json({ error: "Application not found." });
    return res.status(200).json({ application: rows[0] });
  } catch (error) { return res.status(500).json({ error: "Could not update application." }); }
};