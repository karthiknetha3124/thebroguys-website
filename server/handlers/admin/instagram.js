const crypto=require("crypto");
const {requireAdmin,isSameOrigin}=require("../../lib/admin");
const {getDb}=require("../../lib/db");
const STATE_COOKIE="broguys_ig_oauth";
const BASE="https://graph.instagram.com";
const VERSION=process.env.INSTAGRAM_GRAPH_VERSION||"v27.0";
const clean=(v,n=2000)=>typeof v==="string"?v.trim().slice(0,n):"";
const safe=(a,b)=>{const x=Buffer.from(String(a||"")),y=Buffer.from(String(b||""));return x.length===y.length&&crypto.timingSafeEqual(x,y)};
const key=()=>{const k=process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY||"";if(!/^[a-f0-9]{64}$/i.test(k))throw Error("Instagram token encryption is not configured.");return Buffer.from(k,"hex")};
const sign=s=>crypto.createHmac("sha256",process.env.ADMIN_SESSION_SECRET||"").update(s).digest("base64url");
const getCookie=(req,n)=>{const x=(req.headers.cookie||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(n+"="));return x?decodeURIComponent(x.slice(n.length+1)):""};
const stateCookie=(v,age=600)=>STATE_COOKIE+"="+encodeURIComponent(v)+"; HttpOnly; Secure; SameSite=Lax; Path=/api/admin/instagram; Max-Age="+age;
function seal(value){const iv=crypto.randomBytes(12),c=crypto.createCipheriv("aes-256-gcm",key(),iv),data=Buffer.concat([c.update(value,"utf8"),c.final()]);return{ciphertext:data.toString("base64"),iv:iv.toString("base64"),tag:c.getAuthTag().toString("base64")}}
function unseal(r){const d=crypto.createDecipheriv("aes-256-gcm",key(),Buffer.from(r.token_iv,"base64"));d.setAuthTag(Buffer.from(r.token_tag,"base64"));return Buffer.concat([d.update(Buffer.from(r.token_ciphertext,"base64")),d.final()]).toString("utf8")}
function configured(){return Boolean(process.env.INSTAGRAM_APP_ID&&process.env.INSTAGRAM_APP_SECRET&&process.env.INSTAGRAM_REDIRECT_URI&&/^[a-f0-9]{64}$/i.test(process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY||""))}
async function tables(sql){
 await sql`CREATE TABLE IF NOT EXISTS public.instagram_connections(id text PRIMARY KEY DEFAULT 'thebroguys',instagram_user_id text NOT NULL,username text,account_type text,token_ciphertext text NOT NULL,token_iv text NOT NULL,token_tag text NOT NULL,token_expires_at timestamptz,connected_at timestamptz NOT NULL DEFAULT NOW(),updated_at timestamptz NOT NULL DEFAULT NOW())`;
 await sql`CREATE TABLE IF NOT EXISTS public.instagram_media(id text PRIMARY KEY,caption text,media_type text,media_product_type text,thumbnail_url text,permalink text,published_at timestamptz,like_count integer,comments_count integer,synced_at timestamptz NOT NULL DEFAULT NOW())`;
}
async function api(path,token,params={}){const u=new URL(BASE+"/"+VERSION+"/"+path.replace(/^\/+/,""));Object.entries({...params,access_token:token}).forEach(([k,v])=>{if(v!==undefined&&v!==null&&v!=="")u.searchParams.set(k,String(v))});const r=await fetch(u);const d=await r.json().catch(()=>({}));if(!r.ok||d.error)throw Error(d.error?.message||"Instagram API request failed ("+r.status+").");return d}
async function connection(sql){const rows=await sql`SELECT * FROM public.instagram_connections WHERE id='thebroguys' LIMIT 1`;return rows[0]||null}
async function refreshToken(sql,row){let token=unseal(row);const expiry=new Date(row.token_expires_at||0).getTime();if(expiry&&expiry-Date.now()<10*86400000){const u=new URL(BASE+"/refresh_access_token");u.searchParams.set("grant_type","ig_refresh_token");u.searchParams.set("access_token",token);const r=await fetch(u);const d=await r.json().catch(()=>({}));if(r.ok&&d.access_token){token=d.access_token;const e=seal(token),until=new Date(Date.now()+Number(d.expires_in||5184000)*1000);await sql`UPDATE public.instagram_connections SET token_ciphertext=${e.ciphertext},token_iv=${e.iv},token_tag=${e.tag},token_expires_at=${until.toISOString()},updated_at=NOW() WHERE id='thebroguys'`}else if(expiry<Date.now())throw Error("Instagram connection expired. Please reconnect.")}return token}
module.exports=async function(req,res){
 const route=clean(req.query?.route,100),action=route.split("/").pop();
 // The OAuth callback is a cross-site top-level redirect; the admin cookie is SameSite=Strict.
 // The short-lived signed state cookie authenticates this callback instead.
 if(action!=="callback"&&!requireAdmin(req,res))return;
 try{
  const sql=getDb();await tables(sql);
  if(action==="connect"&&req.method==="GET"){
   if(!configured())return res.status(503).json({error:"Instagram setup is incomplete. Add the four Instagram environment variables in Vercel."});
   const state=crypto.randomBytes(32).toString("base64url");res.setHeader("Set-Cookie",stateCookie(state+"."+sign(state)));
   const u=new URL("https://www.instagram.com/oauth/authorize");u.searchParams.set("client_id",process.env.INSTAGRAM_APP_ID);u.searchParams.set("redirect_uri",process.env.INSTAGRAM_REDIRECT_URI);u.searchParams.set("response_type","code");u.searchParams.set("scope","instagram_business_basic,instagram_business_manage_insights");u.searchParams.set("state",state);return res.redirect(302,u.toString())
  }
  if(action==="callback"&&req.method==="GET"){
   const p=getCookie(req,STATE_COOKIE).split("."),state=clean(req.query?.state,300);
   if(p.length!==2||!state||!safe(state,p[0])||!safe(sign(p[0]),p[1])){res.setHeader("Set-Cookie",stateCookie("",0));return res.redirect(302,"/admin/instagram.html?error=state")}
   res.setHeader("Set-Cookie",stateCookie("",0));const code=clean(req.query?.code,2000);if(!code||req.query?.error)return res.redirect(302,"/admin/instagram.html?error=cancelled");
   const form=new URLSearchParams({client_id:process.env.INSTAGRAM_APP_ID,client_secret:process.env.INSTAGRAM_APP_SECRET,grant_type:"authorization_code",redirect_uri:process.env.INSTAGRAM_REDIRECT_URI,code});
   const a=await fetch("https://api.instagram.com/oauth/access_token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});const short=await a.json().catch(()=>({}));if(!a.ok||!short.access_token)throw Error(short.error_message||"Instagram authorization failed.");
   const u=new URL(BASE+"/access_token");u.searchParams.set("grant_type","ig_exchange_token");u.searchParams.set("client_secret",process.env.INSTAGRAM_APP_SECRET);u.searchParams.set("access_token",short.access_token);
   const b=await fetch(u),long=await b.json().catch(()=>({}));if(!b.ok||!long.access_token)throw Error(long.error?.message||"Could not exchange Instagram token.");
   const profile=await api("me",long.access_token,{fields:"user_id,username,account_type,media_count"}),e=seal(long.access_token),expiry=new Date(Date.now()+Number(long.expires_in||5184000)*1000);
   await sql`INSERT INTO public.instagram_connections(id,instagram_user_id,username,account_type,token_ciphertext,token_iv,token_tag,token_expires_at,connected_at,updated_at) VALUES('thebroguys',${String(profile.user_id||profile.id)},${profile.username||null},${profile.account_type||null},${e.ciphertext},${e.iv},${e.tag},${expiry.toISOString()},NOW(),NOW()) ON CONFLICT(id) DO UPDATE SET instagram_user_id=EXCLUDED.instagram_user_id,username=EXCLUDED.username,account_type=EXCLUDED.account_type,token_ciphertext=EXCLUDED.token_ciphertext,token_iv=EXCLUDED.token_iv,token_tag=EXCLUDED.token_tag,token_expires_at=EXCLUDED.token_expires_at,updated_at=NOW()`;
   return res.redirect(302,"/admin/instagram.html?connected=1")
  }
  if(action==="status"&&req.method==="GET"){const row=await connection(sql);return res.status(200).json({configured:configured(),connected:Boolean(row),username:row?.username||null,account_type:row?.account_type||null,token_expires_at:row?.token_expires_at||null,redirect_uri:process.env.INSTAGRAM_REDIRECT_URI||null})}
  if(action==="media"&&req.method==="GET"){
   const row=await connection(sql);if(!row)return res.status(409).json({error:"Connect the Instagram account first."});const token=await refreshToken(sql,row);
   const d=await api(row.instagram_user_id+"/media",token,{fields:"id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count",limit:50,after:clean(req.query?.after,500)});
   const reels=(d.data||[]).filter(x=>x.media_product_type==="REELS"||(x.media_type==="VIDEO"&&!x.media_product_type));
   for(const x of reels)await sql`INSERT INTO public.instagram_media(id,caption,media_type,media_product_type,thumbnail_url,permalink,published_at,like_count,comments_count,synced_at) VALUES(${x.id},${x.caption||null},${x.media_type||null},${x.media_product_type||"REELS"},${x.thumbnail_url||null},${x.permalink||null},${x.timestamp||null},${Number(x.like_count||0)},${Number(x.comments_count||0)},NOW()) ON CONFLICT(id) DO UPDATE SET caption=EXCLUDED.caption,media_type=EXCLUDED.media_type,media_product_type=EXCLUDED.media_product_type,thumbnail_url=EXCLUDED.thumbnail_url,permalink=EXCLUDED.permalink,published_at=EXCLUDED.published_at,like_count=EXCLUDED.like_count,comments_count=EXCLUDED.comments_count,synced_at=NOW()`;
   res.setHeader("Cache-Control","private, no-store");return res.status(200).json({reels,paging:{next:d.paging?.next||null,after:d.paging?.cursors?.after||null},account:{username:row.username,account_type:row.account_type}})
  }
  if(action==="disconnect"&&req.method==="POST"){if(!isSameOrigin(req))return res.status(403).json({error:"Request origin not allowed."});await sql`DELETE FROM public.instagram_connections WHERE id='thebroguys'`;await sql`DELETE FROM public.instagram_media`;return res.status(200).json({ok:true})}
  return res.status(405).json({error:"Method not allowed."})
 }catch(e){console.error("Instagram integration error:",e.message);return res.status(500).json({error:/expired|reconnect|setup|encryption/i.test(e.message)?e.message:"Instagram could not be reached. Please try again."})}
};
