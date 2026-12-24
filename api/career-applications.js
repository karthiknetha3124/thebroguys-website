const { getDb } = require("./_lib/db");
const crypto = require("crypto");

const MAX_RESUME_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);

function clean(value, max) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function validInstagram(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ["instagram.com", "www.instagram.com"].includes(url.hostname) && /^\/[A-Za-z0-9._]+\/?$/.test(url.pathname);
  } catch { return false; }
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  try {
    const body = req.body || {};
    const fullName = clean(body.full_name, 120);
    const email = clean(body.email, 254).toLowerCase();
    const phone = clean(body.phone, 30);
    const location = clean(body.location, 120);
    const instagram = clean(body.instagram_url, 300);
    const experience = clean(body.experience, 120);
    const message = clean(body.message, 2000);
    const filename = clean(body.resume_filename, 180);
    const contentType = clean(body.resume_content_type, 120);
    const resumeBase64 = typeof body.resume_base64 === "string" ? body.resume_base64 : "";

    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !validInstagram(instagram)) {
      return res.status(400).json({ error: "Please provide your name, a valid email, phone number and Instagram profile link." });
    }
    if (!filename || !ALLOWED.has(contentType) || !resumeBase64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(resumeBase64)) {
      return res.status(400).json({ error: "Please attach your resume as a PDF, DOC or DOCX file." });
    }
    const resume = Buffer.from(resumeBase64, "base64");
    if (!resume.length || resume.length > MAX_RESUME_BYTES) return res.status(413).json({ error: "Your resume must be smaller than 2 MB." });
    if (contentType === "application/pdf" && resume.subarray(0, 5).toString() !== "%PDF-") return res.status(400).json({ error: "The uploaded PDF could not be verified." });
    if (contentType !== "application/pdf" && !filename.toLowerCase().match(/\.(doc|docx)$/)) return res.status(400).json({ error: "Please upload a valid DOC or DOCX resume." });

    const id = crypto.randomUUID();
    const sql = getDb();
    await sql`INSERT INTO public.career_applications
      (id, full_name, email, phone, location, instagram_url, experience, message, resume_filename, resume_content_type, resume_base64)
      VALUES (${id}::uuid, ${fullName}, ${email}, ${phone}, ${location || null}, ${instagram}, ${experience || null}, ${message || null}, ${filename}, ${contentType}, ${resumeBase64})`;

    let emailSent = false;
    if (process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL) {
      const safe = (s) => String(s || "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
      const html = `<h2>New Careers Application — The Broguys</h2>
        <p><b>Name:</b> ${safe(fullName)}</p><p><b>Email:</b> ${safe(email)}</p><p><b>Phone:</b> ${safe(phone)}</p>
        <p><b>Location:</b> ${safe(location || "Not provided")}</p><p><b>Instagram:</b> <a href="${safe(instagram)}">${safe(instagram)}</a></p>
        <p><b>Experience:</b> ${safe(experience || "Not provided")}</p><p><b>Additional details:</b><br>${safe(message || "Not provided")}</p>
        <p><b>Resume:</b> ${safe(filename)} (available in the Careers Applications section of the admin dashboard)</p>
        <p><a href="https://thebroguys.in/admin/careers.html">Open Careers Applications ↗</a></p>`;
      const mail = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.RESEND_FROM_EMAIL, to: ["info.thebroguys@gmail.com"], subject: `New careers application: ${fullName}`, html })
      });
      emailSent = mail.ok;
    }
    return res.status(201).json({ ok: true, emailSent });
  } catch (error) {
    return res.status(500).json({ error: "We couldn't submit your application just now. Please try again." });
  }
};