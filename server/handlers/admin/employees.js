const { requireAdmin, isSameOrigin } = require("../../lib/admin");
const { getDb } = require("../../lib/db");
module.exports = async function handler(req,res){
 if(!requireAdmin(req,res)) return;
 try { const sql=getDb();
  if(req.method==="GET"){const rows=await sql`SELECT id,record,created_at,updated_at FROM public.employees ORDER BY created_at DESC`;return res.status(200).json({employees:rows.map(x=>({...x.record,employeeId:x.id}))})}
  if(req.method==="POST"||req.method==="PUT"){if(!isSameOrigin(req))return res.status(403).json({error:"Request origin not allowed."});const record=req.body||{};const id=String(record.employeeId||"").trim();if(!id||!record.name||typeof record.name!=="string")return res.status(400).json({error:"Employee ID and name are required."});await sql`INSERT INTO public.employees(id,record,updated_at) VALUES(${id},${JSON.stringify(record)}::jsonb,NOW()) ON CONFLICT(id) DO UPDATE SET record=EXCLUDED.record,updated_at=NOW()`;return res.status(200).json({ok:true,employee:record})}
  if(req.method==="DELETE"){if(!isSameOrigin(req))return res.status(403).json({error:"Request origin not allowed."});const id=String(req.body?.employeeId||"");await sql`DELETE FROM public.employees WHERE id=${id}`;return res.status(200).json({ok:true})}
  return res.status(405).json({error:"Method not allowed."});
 }catch(e){return res.status(500).json({error:"Employee records are temporarily unavailable."})}
}
