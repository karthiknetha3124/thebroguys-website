const { requireAdmin, isSameOrigin } = require("../../lib/admin");
const { getDb } = require("../../lib/db");
module.exports = async function handler(req,res){
 if(!requireAdmin(req,res)) return;
 try { const sql=getDb();
  if(req.method==="GET"){const rows=await sql`SELECT id,record,created_at,updated_at FROM public.quotations ORDER BY created_at DESC`;return res.status(200).json({quotations:rows.map(x=>({...x.record,id:x.id}))})}
  if(req.method==="POST"||req.method==="PUT"){if(!isSameOrigin(req))return res.status(403).json({error:"Request origin not allowed."});const record=req.body||{};const id=String(record.id||"").trim();if(!id||!record.clientName||!Array.isArray(record.items))return res.status(400).json({error:"Quotation ID, client and service items are required."});await sql`INSERT INTO public.quotations(id,record,updated_at) VALUES(${id},${JSON.stringify(record)}::jsonb,NOW()) ON CONFLICT(id) DO UPDATE SET record=EXCLUDED.record,updated_at=NOW()`;return res.status(200).json({ok:true,quotation:record})}
  if(req.method==="DELETE"){if(!isSameOrigin(req))return res.status(403).json({error:"Request origin not allowed."});const id=String(req.body?.id||"");await sql`DELETE FROM public.quotations WHERE id=${id}`;return res.status(200).json({ok:true})}
  return res.status(405).json({error:"Method not allowed."});
 }catch(e){return res.status(500).json({error:"Quotation records are temporarily unavailable."})}
}
