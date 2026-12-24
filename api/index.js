const routes = {
  "content": require("../server/handlers/content"),
  "blogs": require("../server/handlers/blogs"),
  "enquiries": require("../server/handlers/enquiries"),
  "admin/content": require("../server/handlers/admin/content"),
  "admin/blogs": require("../server/handlers/admin/blogs"),
  "admin/enquiries": require("../server/handlers/admin/enquiries"),
  "admin/crm": require("../server/handlers/admin/crm"),
  "admin/employees": require("../server/handlers/admin/employees"),
  "admin/quotations": require("../server/handlers/admin/quotations"),
  "admin/upload": require("../server/handlers/admin/upload"),
  "admin/login": require("../server/handlers/admin/login"),
  "admin/instagram/connect": require("../server/handlers/admin/instagram"),
  "admin/instagram/callback": require("../server/handlers/admin/instagram"),
  "admin/instagram/status": require("../server/handlers/admin/instagram"),
  "admin/instagram/media": require("../server/handlers/admin/instagram"),
  "admin/instagram/disconnect": require("../server/handlers/admin/instagram")
};

module.exports = async function handler(req, res) {
  const raw = req.query && req.query.route;
  const key = (Array.isArray(raw) ? raw : [raw])
    .filter(Boolean)
    .join("/")
    .replace(/^\/+|\/+$/g, "");
  const target = routes[key];
  if (!target) return res.status(404).json({ error: "API route not found.", route: key || null });
  return target(req, res);
};
