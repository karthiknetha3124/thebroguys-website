const { getDb } = require("./_lib/db");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const rows = await getDb()`SELECT slug, path, title, category, read_time AS "readTime", excerpt FROM public.blog_posts WHERE published = TRUE ORDER BY created_at DESC`;
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json({ blogs: rows });
  } catch (error) {
    return res.status(500).json({ error: "Journal is temporarily unavailable." });
  }
};
