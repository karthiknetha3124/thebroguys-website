const { makeSession, cookieHeader, isSameOrigin, requireAdmin } = require("../../lib/admin");

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    if (!requireAdmin(req, res)) return;
    return res.status(200).json({ ok: true });
  }
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", cookieHeader("", 0));
    return res.status(200).json({ ok: true });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });

  const configured = process.env.ADMIN_PASSWORD;
  const supplied = req.body && req.body.password;
  if (!configured || typeof supplied !== "string") {
    return res.status(503).json({ error: "Admin sign-in is not configured yet." });
  }

  const crypto = require("crypto");
  const a = Buffer.from(supplied);
  const b = Buffer.from(configured);
  const matches = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!matches) return res.status(401).json({ error: "That password doesn't match." });
  if (!process.env.ADMIN_SESSION_SECRET) {
    return res.status(503).json({ error: "Admin session security is not configured yet." });
  }

  res.setHeader("Set-Cookie", cookieHeader(makeSession()));
  return res.status(200).json({ ok: true });
};
