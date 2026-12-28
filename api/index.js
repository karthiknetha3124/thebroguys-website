const routes = {
  "content": require("../server/handlers/content"),
  "blogs": require("../server/handlers/blogs"),
  "enquiries": require("../server/handlers/enquiries"),
  "admin/content": require("../server/handlers/admin/content"),
  "admin/blogs": require("../server/handlers/admin/blogs"),
  "admin/enquiries": require("../server/handlers/admin/enquiries"),
  "admin/career-offers": require("../server/handlers/admin/career-offers"),
  "admin/crm": require("../server/handlers/admin/crm"),
  "admin/employees": require("../server/handlers/admin/employees"),
  "admin/quotations": require("../server/handlers/admin/quotations"),
  "admin/upload": require("../server/handlers/admin/upload"),
  "admin/login": require("../server/handlers/admin/login")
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
