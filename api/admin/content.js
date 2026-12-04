const { requireAdmin } = require("../_lib/admin");

const OWNER = "karthiknetha3124";
const REPO = "thebroguys-website";
const PATH = "data/site-content.json";
const API = "https://api.github.com";

async function github(path, options = {}) {
  const token = process.env.GITHUB_CONTENT_TOKEN;
  if (!token) throw new Error("GitHub content access is not configured.");
  const response = await fetch(`${API}/repos/${OWNER}/${REPO}/contents/${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "GitHub request failed.");
  return data;
}

module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  try {
    if (req.method === "GET") {
      const file = await github(PATH);
      const content = Buffer.from(file.content, "base64").toString("utf8");
      return res.status(200).json({ content: JSON.parse(content), sha: file.sha });
    }
    if (req.method === "PUT") {
      const content = req.body && req.body.content;
      const sha = req.body && req.body.sha;
      if (!content || typeof content !== "object" || Array.isArray(content)) {
        return res.status(400).json({ error: "Content must be a JSON object." });
      }
      const existing = await github(PATH);
      const body = {
        message: "Update website content from The Broguys admin",
        content: Buffer.from(JSON.stringify(content, null, 2), "utf8").toString("base64"),
        sha: sha || existing.sha
      };
      const saved = await github(PATH, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      return res.status(200).json({ ok: true, commit: saved.commit && saved.commit.html_url });
    }
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    const status = error.message && error.message.includes("not configured") ? 503 : 500;
    return res.status(status).json({ error: error.message || "Unable to access website content." });
  }
};
