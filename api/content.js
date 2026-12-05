const { getDb } = require("../_lib/db");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const rows = await getDb()`SELECT content FROM public.site_content WHERE id = 1`;
    if (!rows.length) return res.status(503).json({ error: "Website content is not available." });
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json(rows[0].content);
  } catch (error) {
    return res.status(500).json({ error: "Website content is temporarily unavailable." });
  }
};
