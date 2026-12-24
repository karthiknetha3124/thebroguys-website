const { isSameOrigin } = require("./_lib/admin");
const { getDb } = require("./_lib/db");
const LIMITS = new Map();
function text(value, max) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
  const body = req.body || {};
  if (body.type === "career_application") {
    const fullName=text(body.full_name,120), applicantEmail=text(body.email,254).toLowerCase(), phone=text(body.phone,30), location=text(body.location,120), instagram=text(body.instagram_url,300), experience=text(body.experience,120), message=text(body.message,2000), filename=text(body.resume_filename,180), contentType=text(body.resume_content_type,120), resumeBase64=typeof body.resume_base64==="string"?body.resume_base64:"";
    let instagramUrl; try { instagramUrl=new URL(instagram); } catch { instagramUrl=null; }
    if(!fullName||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)||!phone||!instagramUrl||instagramUrl.protocol!=="https:"||!["instagram.com","www.instagram.com"].includes(instagramUrl.hostname)||!/^\/[A-Za-z0-9._]+\/?$/.test(instagramUrl.pathname)) return res.status(400).json({error:"Please provide your name, a valid email, phone number and Instagram profile link."});
    const allowed=new Set(["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]);
    if(!filename||!allowed.has(contentType)||!resumeBase64||!/^[A-Za-z0-9+/]+={0,2}$/.test(resumeBase64)) return res.status(400).json({error:"Please attach your resume as a PDF, DOC or DOCX file."});
    const resume=Buffer.from(resumeBase64,"base64");
    if(!resume.length||resume.length>2*1024*1024) return res.status(413).json({error:"Your resume must be smaller than 2 MB."});
    if(contentType==="application/pdf"&&resume.subarray(0,5).toString()!=="%PDF-") return res.status(400).json({error:"The uploaded PDF could not be verified."});
    if(contentType!=="application/pdf"&&!/\.(doc|docx)$/i.test(filename)) return res.status(400).json({error:"Please upload a valid DOC or DOCX resume."});
    try {
      const sql=getDb();
      await sql`INSERT INTO public.career_applications(full_name,email,phone,location,instagram_url,experience,message,resume_filename,resume_content_type,resume_base64) VALUES(${fullName},${applicantEmail},${phone},${location||null},${instagram},${experience||null},${message||null},${filename},${contentType},${resumeBase64})`;
      let emailSent=false;
      if(process.env.RESEND_API_KEY&&process.env.RESEND_FROM_EMAIL){
        const safe=s=>String(s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
        const html=`<h2>New Careers Application — The Broguys</h2><p><b>Name:</b> ${safe(fullName)}</p><p><b>Email:</b> ${safe(applicantEmail)}</p><p><b>Phone:</b> ${safe(phone)}</p><p><b>Location:</b> ${safe(location||"Not provided")}</p><p><b>Instagram:</b> <a href="${safe(instagram)}">${safe(instagram)}</a></p><p><b>Experience:</b> ${safe(experience||"Not provided")}</p><p><b>Additional details:</b><br>${safe(message||"Not provided")}</p><p><b>Resume:</b> ${safe(filename)} (download it from the admin page)</p><p><a href="https://thebroguys.in/admin/careers.html">Open Careers Applications ↗</a></p>`;
        try{const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL,to:["info.thebroguys@gmail.com"],subject:`New careers application: ${fullName}`,html,attachments:[{filename,content:resumeBase64}]})});emailSent=mail.ok;}catch(e){console.error("Careers notification error:",e.message);}
      }
      return res.status(201).json({ok:true,emailSent});
    } catch(error){console.error("Career application error:",error.message);return res.status(502).json({error:"We couldn't submit your application just now. Please try again."});}
  }
  if (text(body.website, 200)) return res.status(200).json({ ok: true });
  const name=text(body.name,120), email=text(body.email,254).toLowerCase(), company=text(body.company,160), service=text(body.service,120), project_description=text(body.project_description,5000);
  if (!name || !email || !service) return res.status(400).json({ error: "Please complete your name, email and service." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Please enter a valid email address." });
  const ip=String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const now=Date.now(), recent=(LIMITS.get(ip)||[]).filter(time=>now-time<600000);
  if (recent.length>=8) return res.status(429).json({ error: "Too many submissions. Please try again later." });
  recent.push(now); LIMITS.set(ip,recent);
  try {
    await getDb()`INSERT INTO public.enquiries (name,email,company,service,project_description) VALUES (${name},${email},${company||null},${service},${project_description||null})`;
    return res.status(201).json({ ok:true, message:"Thanks for reaching out. Your message has been received." });
  } catch (error) { console.error("Enquiry submission error:",error.message); return res.status(502).json({ error:"We couldn\'t send your enquiry just now. Please try again." }); }
}
