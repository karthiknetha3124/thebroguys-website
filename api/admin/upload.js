const { requireAdmin } = require("../_lib/admin");

const OWNER = "karthiknetha3124";
const REPO = "thebroguys-website";
const API = "https://api.github.com";
const MAX_BYTES = 3 * 1024 * 1024;

module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });

  try {
    if (!process.env.GITHUB_CONTENT_TOKEN) {
      return res.status(503).json({ error: "GitHub image storage is not configured yet." });
    }
    const { name, dataUrl } = req.body || {};
    if (typeof name !== "string" || typeof dataUrl !== "string") {
      return res.status(400).json({ error: "Choose an image to upload." });
    }
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.status(400).json({ error: "Use a JPG, PNG, WebP or GIF image." });
    const bytes = Buffer.from(match[2], "base64");
    if (!bytes.length || bytes.length > MAX_BYTES) {
      return res.status(413).json({ error: "Images must be smaller than 3 MB." });
    }
    const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" })[match[1]];
    const safeName = name.toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "broguys-image";
    const path = `assets/uploads/${safeName}-${Date.now()}.${extension}`;
    const response = await fetch(`${API}/repos/${OWNER}/${REPO}/contents/${path}`, {
      method: "PUT",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${process.env.GITHUB_CONTENT_TOKEN}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: `Upload image from The Broguys admin: ${safeName}`,
        content: bytes.toString("base64")
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || "Image upload failed.");
    return res.status(200).json({ ok: true, url: `/${path}`, path, commit: result.commit && result.commit.html_url });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Unable to upload image." });
  }
};
