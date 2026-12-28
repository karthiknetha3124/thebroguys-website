const { requireAdmin, isSameOrigin } = require("../../lib/admin");
const { getDb } = require("../../lib/db");
const STATUSES = ["Draft", "Issued", "Accepted", "Declined", "Withdrawn"];
const clean = (v, n=500) => typeof v === "string" ? v.trim().slice(0,n) : "";
const validDate = v => !v || /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v);
module.exports = async function handler(req,res) {
 if(!requireAdmin(req,res)) return;
 try {
  const sql=getDb();
  if(req.method==="GET" && req.query?.action==="next-number") {
   const year=Number(req.query?.year);
   if(!Number.isInteger(year)||year<2000||year>2100) return res.status(400).json({error:"A valid employee-number year is required."});
   await sql`CREATE TABLE IF NOT EXISTS public.career_offer_sequences (
    year integer PRIMARY KEY,
    last_number integer NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT NOW()
   )`;
   const prefix="BG-"+year+"-",legacyPrefix="BG-EMP-"+year+"-";
   const existing=await sql`SELECT employee_number FROM public.career_offers
    WHERE employee_number LIKE ${prefix+"%"} OR employee_number LIKE ${legacyPrefix+"%"}`;
   let maxNumber=0;
   for(const row of existing){
    const match=String(row.employee_number||"").match(new RegExp("^BG-(?:EMP-)?"+year+"-(\\d{1,3})$"));
    if(match) maxNumber=Math.max(maxNumber,Number(match[1]));
   }
   const nextNumber=maxNumber+1;
   const allocated=await sql`INSERT INTO public.career_offer_sequences(year,last_number,updated_at)
    VALUES(${year},${nextNumber},NOW())
    ON CONFLICT(year) DO UPDATE SET
     last_number=GREATEST(public.career_offer_sequences.last_number+1,EXCLUDED.last_number),
     updated_at=NOW()
    RETURNING last_number`;
   const number=Number(allocated[0]?.last_number||nextNumber);
   return res.status(200).json({employee_number:"BG-"+year+"-"+String(number).padStart(3,"0")});
  }
  if(req.method==="GET") { const rows=await sql`SELECT * FROM public.career_offers ORDER BY created_at DESC LIMIT 300`; return res.status(200).json({offers:rows}); }
  if(req.method==="POST") {
   if(!isSameOrigin(req)) return res.status(403).json({error:"Request origin not allowed."});
   const b=req.body||{}, employeeNumber=clean(b.employee_number,40), name=clean(b.candidate_name,120), email=clean(b.candidate_email,254).toLowerCase(), title=clean(b.job_title,140);
   if(!employeeNumber||!name||!email||!title) return res.status(400).json({error:"Employee number, candidate name, email and job position are required."});
   if(email.split('@').length!==2||!email.split('@')[1].includes('.')||email.includes(' ')) return res.status(400).json({error:"Enter a valid candidate email."});
   const compensationType=["Salary","Commission","Unpaid","Other"].includes(clean(b.compensation_type,20))?clean(b.compensation_type,20):"Salary";
   const salary=compensationType==="Salary"&&b.salary_amount!==""&&b.salary_amount!==null&&b.salary_amount!==undefined?Number(b.salary_amount):null;
   const commission=compensationType==="Commission"&&b.commission_percentage!==""&&b.commission_percentage!==null&&b.commission_percentage!==undefined?Number(b.commission_percentage):null;
   if(salary!==null&&(!Number.isFinite(salary)||salary<0||salary>999999999)) return res.status(400).json({error:"Enter a valid salary amount."});
   if(compensationType==="Commission"&&(commission===null||!Number.isFinite(commission)||commission<0||commission>100)) return res.status(400).json({error:"Enter a commission percentage between 0 and 100."});
   const offerDate=clean(b.offer_date,10), startDate=clean(b.start_date,10), deadline=clean(b.response_deadline,10);
   if(!validDate(offerDate)||!validDate(startDate)||!validDate(deadline)) return res.status(400).json({error:"Enter valid offer, joining and response dates."});
   const applicationId=clean(b.application_id,40);
   if(applicationId&&!/^[0-9a-f-]{36}$/i.test(applicationId)) return res.status(400).json({error:"Invalid candidate application reference."});
   const rows=await sql`INSERT INTO public.career_offers(application_id,employee_number,candidate_name,candidate_email,candidate_phone,candidate_address,job_title,department,employment_type,work_location,reporting_to,start_date,offer_date,salary_amount,salary_period,probation_period,response_deadline,additional_terms,terms_conditions,status,compensation_type,commission_percentage)
   VALUES (${applicationId||null}::uuid,${employeeNumber},${name},${email},${clean(b.candidate_phone,40)},${clean(b.candidate_address,500)},${title},${clean(b.department,120)},${clean(b.employment_type,50)||"Full-time"},${clean(b.work_location,160)||"Bengaluru"},${clean(b.reporting_to,120)},NULLIF(${startDate},'')::date,COALESCE(NULLIF(${offerDate},'')::date,CURRENT_DATE),${salary},${clean(b.salary_period,30)||"Monthly"},${clean(b.probation_period,80)||"3 months"},NULLIF(${deadline},'')::date,${clean(b.additional_terms,5000)},${clean(b.terms_conditions,12000)},'Draft',${compensationType},${commission}) RETURNING *`;
   return res.status(201).json({offer:rows[0]});
  }
  if(req.method==="DELETE") {
   if(!isSameOrigin(req)) return res.status(403).json({error:"Request origin not allowed."});
   const id=clean(req.body?.id,40);
   if(!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({error:"A valid offer letter is required."});
   const rows=await sql`DELETE FROM public.career_offers WHERE id=${id}::uuid AND status='Draft' RETURNING id`;
   if(!rows.length) return res.status(409).json({error:"Only draft offer letters can be deleted. Issued or completed offers are protected."});
   return res.status(200).json({deleted:true,id:rows[0].id});
  }
  if(req.method==="PATCH") {
   if(!isSameOrigin(req)) return res.status(403).json({error:"Request origin not allowed."});
   const id=clean(req.body?.id,40), status=clean(req.body?.status,30);
   if(!/^[0-9a-f-]{36}$/i.test(id)||!STATUSES.includes(status)) return res.status(400).json({error:"A valid offer and status are required."});
   const rows=await sql`UPDATE public.career_offers SET status=${status},updated_at=NOW() WHERE id=${id}::uuid RETURNING *`;
   if(!rows.length) return res.status(404).json({error:"Offer letter not found."});
   return res.status(200).json({offer:rows[0]});
  }
  return res.status(405).json({error:"Method not allowed."});
 } catch(error) {
  if(error.code==="23505") return res.status(409).json({error:"That employee number already exists. Generate a fresh employee number and try again."});
  console.error("Career offer request failed:",error.message);
  return res.status(500).json({error:"Could not save or load offer letters."});
 }
};