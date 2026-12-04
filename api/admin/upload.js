const { requireAdmin } = require("../_lib/admin");

const OWNER = "karthiknetha3124";
const REPO = "thebroguys-website";
const API = "https://api.github.com";
const CONTENT_PATH = "data/site-content.json";
const MAX_BYTES = 3 * 1024 * 1024;

async function github(path, options = {}) {
  const response = await fetch(`${API}/repos/${OWNER}/${REPO}/contents/${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${process.env.GITHUB_CONTENT_TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.headers || {})
    }
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "GitHub request failed.");
  return result;
}

module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });

  try {
    if (!process.env.GITHUB_CONTENT_TOKEN) {
      return res.status(503).json({ error: "GitHub image storage is not configured yet." });
    }
    const { name, dataUrl, page, key } = req.body || {};
    if (typeof name !== "string" || typeof dataUrl !== "string" || typeof page !== "string" || typeof key !== "string") {
      return res.status(400).json({ error: "Choose an image from an image card first." });
    }

    // Verify the target exists and is an image before uploading anything.
    const contentFile = await github(CONTENT_PATH);
    const content = JSON.parse(Buffer.from(contentFile.content, "base64").toString("utf8"));
    const target = content.pages && content.pages[page] && content.pages[page].elements && content.pages[page].elements[key];
    if (!target || target.type !== "image") return res.status(404).json({ error: "That website image could not be found. Reload the image manager." });

    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.status(400).json({ error: "Use a JPG, PNG, WebP or GIF image." });
    const bytes = Buffer.from(match[2], "base64");
    if (!bytes.length || bytes.length > MAX_BYTES) return res.status(413).json({ error: "Images must be smaller than 3 MB." });

    const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" })[match[1]];
    const safeName = name.toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "broguys-image";
    const path = `assets/uploads/${safeName}-${Date.now()}.${extension}`;
    const uploaded = await github(path, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `Replace ${target.label || key} image from The Broguys admin`,
        content: bytes.toString("base64")
      })
    });

    // Point the selected website element at the newly uploaded image.
    target.src = `/${path}`;
    const saved = await github(CONTENT_PATH, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `Update ${target.label || key} image on ${content.pages[page].label || page}`,
        sha: contentFile.sha,
        content: Buffer.from(JSON.stringify(content, null, 2), "utf8").toString("base64")
      })
    });

    return res.status(200).json({
      ok: true,
      url: `/${path}`,
      commit: saved.commit && saved.commit.html_url,
      imageCommit: uploaded.commit && uploaded.commit.html_url
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Unable to replace image." });
  }
};