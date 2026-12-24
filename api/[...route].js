const routes = {
  "content": require("../server/handlers/content"),
  "blogs": require("../server/handlers/blogs"),
  "enquiries": require("../server/handlers/enquiries"),
  "admin/content": require("../server/handlers/admin/content"),
  "admin/blogs": require("../server/handlers/admin/blogs"),
  "admin/enquiries": require("../server/handlers/admin/enquiries"),
  "admin/employees": require("../server/handlers/admin/employees"),
  "admin/quotations": require("../server/handlers/admin/quotations"),
  "admin/upload": require("../server/handlers/admin/upload"),
  "admin/login": require("../server/handlers/admin/login")
};

module.exports = async function handler(req, res) {
  const route = req.query && req.query.route;
  let key = (Array.isArray(route) ? route : [route]).filter(Boolean).join("/");
  if (!key) {
    const pathname = String(req.url || "").split("?")[0].replace(/\/+$/, "");
    key = pathname.replace(/^\/api\//, "").replace(/^\/+|\/+$/g, "");
  }
  const target = routes[key];
  if (!target) return res.status(404).json({ error: "API route not found.", route: key || null });
  return target(req, res);
};
