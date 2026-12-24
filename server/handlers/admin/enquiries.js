const { requireAdmin, isSameOrigin } = require("../../lib/admin");
const { getDb } = require("../../lib/db");
const STATUSES = ["New", "Contacted", "In Discussion", "Converted", "Lost"];
const CAREER_STATUSES = ["New", "Reviewing", "Shortlisted", "Contacted", "Rejected", "Hired"];
module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  try {
    const sql = getDb();
    if (req.query?.resource === "careers") {
      if (req.method === "GET" && req.query?.action === "resume") {
        const id=String(req.query?.id||"");
        if(!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({error:"A valid application ID is required."});
        const rows=await sql`SELECT resume_filename,resume_content_type,resume_base64 FROM public.career_applications WHERE id=${id}::uuid LIMIT 1`;
        if(!rows.length) return res.status(404).json({error:"Resume not found."});
        const file=rows[0], safeName=String(file.resume_filename||"resume").replace(/[^a-zA-Z0-9._-]/g,"_");
        res.setHeader("Content-Type",file.resume_content_type||"application/octet-stream");
        res.setHeader("Content-Disposition",`attachment; filename="${safeName}"`);
        res.setHeader("Cache-Control","private, no-store");
        return res.status(200).send(Buffer.from(file.resume_base64,"base64"));
      }
      if(req.method==="GET"){
        const applications=await sql`SELECT id,full_name,email,phone,location,instagram_url,experience,message,resume_filename,resume_content_type,status,internal_notes,created_at,updated_at FROM public.career_applications ORDER BY created_at DESC LIMIT 250`;
        return res.status(200).json({applications});
      }
      if(req.method==="DELETE"){
        if(!isSameOrigin(req)) return res.status(403).json({error:"Request origin not allowed."});
        const ids=Array.isArray(req.body?.ids)?req.body.ids:[];
        if(!ids.length||ids.length>250||ids.some(id=>typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))) return res.status(400).json({error:"Select between 1 and 250 valid applications."});
        const removed=await sql`DELETE FROM public.career_applications WHERE id=ANY(${ids}::uuid[]) RETURNING id`;
        return res.status(200).json({deleted:removed.length});
      }
      if(req.method==="PATCH"){
        if(!isSameOrigin(req)) return res.status(403).json({error:"Request origin not allowed."});
        const {id,status,internal_notes}=req.body||{};
        if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({error:"A valid application ID is required."});
        if(status!==undefined&&!CAREER_STATUSES.includes(status)) return res.status(400).json({error:"Invalid application status."});
        if(internal_notes!==undefined&&(typeof internal_notes!=="string"||internal_notes.length>10000)) return res.status(400).json({error:"Notes must be under 10,000 characters."});
        if(status===undefined&&internal_notes===undefined) return res.status(400).json({error:"Nothing to update."});
        const rows=await sql`UPDATE public.career_applications SET status=COALESCE(${status===undefined?null:status},status),internal_notes=COALESCE(${internal_notes===undefined?null:internal_notes},internal_notes),updated_at=NOW() WHERE id=${id}::uuid RETURNING id,status,internal_notes,updated_at`;
        if(!rows.length) return res.status(404).json({error:"Application not found."});
        return res.status(200).json({application:rows[0]});
      }
      if(req.method==="POST" && req.query?.action==="deduplicate"){
        if(!isSameOrigin(req)) return res.status(403).json({error:"Request origin not allowed."});
        const removed=await sql`WITH ranked AS (
          SELECT id, ROW_NUMBER() OVER (
            PARTITION BY lower(trim(full_name)), lower(trim(email)), regexp_replace(coalesce(phone,''),'\\D','','g'),
              lower(trim(coalesce(location,''))), lower(trim(coalesce(instagram_url,''))),
              lower(trim(coalesce(experience,''))), lower(trim(coalesce(message,''))),
              coalesce(resume_filename,''), coalesce(resume_base64,'')
            ORDER BY created_at DESC, id DESC
          ) AS rn
          FROM public.career_applications
        ), deleted AS (
          DELETE FROM public.career_applications WHERE id IN (SELECT id FROM ranked WHERE rn > 1)
          RETURNING id
        ) SELECT id FROM deleted`;
        return res.status(200).json({removed:removed.length,resource:"careers"});
      }
      return res.status(405).json({error:"Method not allowed."});
    }
      if(req.method==="POST" && req.query?.action==="deduplicate"){
        if(!isSameOrigin(req)) return res.status(403).json({error:"Request origin not allowed."});
        if(req.query?.resource==="careers"){
          const removed=await sql`WITH ranked AS (
            SELECT id, ROW_NUMBER() OVER (
              PARTITION BY lower(trim(full_name)), lower(trim(email)), regexp_replace(coalesce(phone,''),'\\D','','g'),
                lower(trim(coalesce(location,''))), lower(trim(coalesce(instagram_url,''))),
                lower(trim(coalesce(experience,''))), lower(trim(coalesce(message,''))),
                coalesce(resume_filename,''), coalesce(resume_base64,'')
              ORDER BY created_at DESC, id DESC
            ) AS rn
            FROM public.career_applications
          ), deleted AS (
            DELETE FROM public.career_applications WHERE id IN (SELECT id FROM ranked WHERE rn > 1)
            RETURNING id
          ) SELECT id FROM deleted`;
          return res.status(200).json({removed:removed.length,resource:"careers"});
        }
        const removed=await sql`WITH ranked AS (
          SELECT id, ROW_NUMBER() OVER (
            PARTITION BY lower(trim(coalesce(name,''))), lower(trim(coalesce(email,''))),
              lower(trim(coalesce(company,''))), lower(trim(coalesce(service,''))),
              lower(trim(coalesce(project_description,'')))
            ORDER BY created_at DESC, id DESC
          ) AS rn
          FROM public.enquiries
        ), deleted AS (
          DELETE FROM public.enquiries WHERE id IN (SELECT id FROM ranked WHERE rn > 1)
          RETURNING id
        ) SELECT id FROM deleted`;
        return res.status(200).json({removed:removed.length,resource:"enquiries"});
      }
    if (req.method === "GET") {
      const enquiries = await sql`SELECT * FROM public.enquiries ORDER BY created_at DESC LIMIT 250`;
      return res.status(200).json({ enquiries });
    }
    if (req.method === "DELETE") {
      if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
      const ids=Array.isArray(req.body?.ids)?req.body.ids:[];
      if(!ids.length||ids.length>250||ids.some(id=>typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))) return res.status(400).json({error:"Select between 1 and 250 valid enquiries."});
      const removed=await sql`DELETE FROM public.enquiries WHERE id=ANY(${ids}::uuid[]) RETURNING id`;
      return res.status(200).json({deleted:removed.length});
    }
    if (req.method === "PATCH") {
      if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
      const { id, status, internal_notes } = req.body || {};
      if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: "A valid enquiry ID is required." });
      if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ error: "Invalid enquiry status." });
      if (internal_notes !== undefined && (typeof internal_notes !== "string" || internal_notes.length > 10000)) return res.status(400).json({ error: "Notes must be under 10,000 characters." });
      if (status === undefined && internal_notes === undefined) return res.status(400).json({ error: "Nothing to update." });
      const rows = await sql`UPDATE public.enquiries SET status = COALESCE(${status === undefined ? null : status}, status), internal_notes = COALESCE(${internal_notes === undefined ? null : internal_notes}, internal_notes), updated_at = NOW() WHERE id = ${id}::uuid RETURNING *`;
      if (!rows.length) return res.status(404).json({ error: "Enquiry not found." });
      return res.status(200).json({ enquiry: rows[0] });
    }
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) { return res.status(500).json({ error: "Could not load enquiries or applications." }); }
}