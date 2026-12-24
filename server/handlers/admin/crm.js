const { requireAdmin, isSameOrigin } = require("../../lib/admin");
const { getDb } = require("../../lib/db");

const STATUSES = ["New", "Contacted", "In Discussion", "Qualified", "Proposal Sent", "Converted", "Lost"];
const ACTIVITY_TYPES = ["Call", "WhatsApp", "Email", "Meeting", "Note"];

function clean(value, max = 5000) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function validId(value) {
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);
}

module.exports = async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  try {
    const sql = getDb();
    if (req.method === "GET") {
      const id = clean(req.query?.id, 80);
      if (id) {
        if (!validId(id)) return res.status(400).json({ error: "A valid lead ID is required." });
        const rows = await sql`SELECT * FROM public.enquiries WHERE id = ${id}::uuid LIMIT 1`;
        if (!rows.length) return res.status(404).json({ error: "Lead not found." });
        const activities = await sql`SELECT id, activity_type, body, created_by, created_at FROM public.enquiry_activities WHERE enquiry_id = ${id}::uuid ORDER BY created_at DESC LIMIT 100`;
        return res.status(200).json({ lead: rows[0], activities });
      }
      const leads = await sql`SELECT * FROM public.enquiries ORDER BY
        CASE WHEN follow_up_at IS NOT NULL AND follow_up_at < NOW() AND status NOT IN ('Converted','Lost') THEN 0 ELSE 1 END,
        created_at DESC LIMIT 500`;
      return res.status(200).json({ leads });
    }

    if (req.method === "POST") {
      if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
      if (req.query?.action === "activity") {
        const id = clean(req.body?.id, 80);
        const type = clean(req.body?.activity_type, 30);
        const body = clean(req.body?.body, 3000);
        const createdBy = clean(req.body?.created_by, 100) || "The Broguys team";
        if (!validId(id)) return res.status(400).json({ error: "A valid lead ID is required." });
        if (!ACTIVITY_TYPES.includes(type) || !body) return res.status(400).json({ error: "Choose an activity type and add a note." });
        const rows = await sql`INSERT INTO public.enquiry_activities(enquiry_id,activity_type,body,created_by)
          VALUES(${id}::uuid,${type},${body},${createdBy}) RETURNING id,activity_type,body,created_by,created_at`;
        await sql`UPDATE public.enquiries SET updated_at=NOW() WHERE id=${id}::uuid`;
        return res.status(201).json({ activity: rows[0] });
      }
      const name = clean(req.body?.name, 120);
      const email = clean(req.body?.email, 254).toLowerCase();
      const company = clean(req.body?.company, 160);
      const service = clean(req.body?.service, 120);
      const description = clean(req.body?.project_description, 5000);
      const source = clean(req.body?.source, 100) || "Manual";
      if (!name || !email || !service) return res.status(400).json({ error: "Name, email and service are required." });
      if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
      const rows = await sql`INSERT INTO public.enquiries(name,email,company,service,project_description,source)
        VALUES(${name},${email},${company || null},${service},${description || null},${source}) RETURNING *`;
      await sql`INSERT INTO public.enquiry_activities(enquiry_id,activity_type,body,created_by)
        VALUES(${rows[0].id},'System','Lead created manually in the CRM.','The Broguys team')`;
      return res.status(201).json({ lead: rows[0] });
    }

    if (req.method === "PATCH") {
      if (!isSameOrigin(req)) return res.status(403).json({ error: "Request origin not allowed." });
      const id = clean(req.body?.id, 80);
      if (!validId(id)) return res.status(400).json({ error: "A valid lead ID is required." });
      const before = await sql`SELECT status FROM public.enquiries WHERE id=${id}::uuid LIMIT 1`;
      if (!before.length) return res.status(404).json({ error: "Lead not found." });

      const body = req.body || {};
      const status = body.status === undefined ? undefined : clean(body.status, 40);
      const assignedTo = body.assigned_to === undefined ? undefined : clean(body.assigned_to, 120);
      const followUp = body.follow_up_at === undefined ? undefined : clean(body.follow_up_at, 50);
      const value = body.estimated_value === undefined ? undefined : body.estimated_value;
      const notes = body.internal_notes === undefined ? undefined : clean(body.internal_notes, 10000);
      const source = body.source === undefined ? undefined : clean(body.source, 100);

      if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ error: "Invalid pipeline stage." });
      if (assignedTo !== undefined && assignedTo.length > 120) return res.status(400).json({ error: "Assignee is too long." });
      if (followUp !== undefined && followUp && !/^\\d{4}-\\d{2}-\\d{2}(T.*)?$/.test(followUp)) return res.status(400).json({ error: "Enter a valid follow-up date." });
      if (value !== undefined && value !== null && (value === "" || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 999999999999)) return res.status(400).json({ error: "Enter a valid estimated value." });
      if (notes !== undefined && typeof body.internal_notes !== "string") return res.status(400).json({ error: "Notes must be text." });

      const rows = await sql`UPDATE public.enquiries SET
        status=COALESCE(${status === undefined ? null : status},status),
        assigned_to=CASE WHEN ${assignedTo === undefined} THEN assigned_to ELSE NULLIF(${assignedTo === undefined ? "" : assignedTo},"") END,
        follow_up_at=CASE WHEN ${followUp === undefined} THEN follow_up_at ELSE NULLIF(${followUp === undefined ? "" : followUp},"")::timestamptz END,
        estimated_value=CASE WHEN ${value === undefined} THEN estimated_value ELSE NULLIF(${value === undefined ? "" : String(value)},"")::numeric END,
        internal_notes=COALESCE(${notes === undefined ? null : notes},internal_notes),
        source=COALESCE(${source === undefined ? null : source},source),
        updated_at=NOW()
        WHERE id=${id}::uuid RETURNING *`;
      if (status !== undefined && status !== before[0].status) {
        await sql`INSERT INTO public.enquiry_activities(enquiry_id,activity_type,body,created_by)
          VALUES(${id}::uuid,'Status change',${"Pipeline moved from " + before[0].status + " to " + status + "."},'The Broguys team')`;
      }
      return res.status(200).json({ lead: rows[0] });
    }
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error("CRM request failed:", error.message);
    return res.status(500).json({ error: "The CRM could not complete that request. Please try again." });
  }
};
