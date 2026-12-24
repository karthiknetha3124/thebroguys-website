const { requireAdmin, isSameOrigin } = require("../../lib/admin");
const { getDb } = require("../../lib/db");

module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  try {
    const sql = getDb();
    if (req.method === "GET") {
      const rows = await sql`SELECT content FROM public.site_content WHERE id = 1`;
      if (!rows.length) return res.status(404).json({ error: "Website content has not been migrated." });
      return res.status(200).json({ content: rows[0].content });
    }
    if (req.method === "PUT") {
      if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
      const content = req.body && req.body.content;
      if (!content || typeof content !== "object" || Array.isArray(content)) return res.status(400).json({ error: "Content must be a JSON object." });
      await sql`INSERT INTO public.site_content (id, content, updated_at) VALUES (1, ${JSON.stringify(content)}::jsonb, NOW()) ON CONFLICT (id) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()`;
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Unable to access website content." });
  }
};
