(function(){
  const $=id=>document.getElementById(id);
  const STATUSES=["New","Contacted","In Discussion","Qualified","Proposal Sent","Converted","Lost"];
  const OPEN=["New","Contacted","In Discussion","Qualified","Proposal Sent"];
  let leads=[],employees=[],selected=null,activities=[];
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=v=>v===null||v===""||v===undefined?"—":"₹"+Number(v).toLocaleString("en-IN",{maximumFractionDigits:0});
  const date=v=>{if(!v)return"Not set";const d=new Date(v);return Number.isNaN(d.getTime())?"Not set":d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})};
  const localDate=v=>{if(!v)return"";const d=new Date(v);return Number.isNaN(d.getTime())?"":new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
  async function api(url,opt={}){const r=await fetch(url,{credentials:"same-origin",...opt,headers:{"Content-Type":"application/json",...(opt.headers||{})}});const d=await r.json().catch(()=>({error:"Unexpected response"}));if(!r.ok)throw new Error(d.error||"Request failed");return d}
  function msg(id,text,ok=false){const el=$(id);if(el){el.textContent=text;el.className="status "+(ok?"good":"bad")}}
  function isOverdue(x){return x.follow_up_at&&new Date(x.follow_up_at)<new Date()&&OPEN.includes(x.status)}
  function todayDue(x){if(!x.follow_up_at||!OPEN.includes(x.status))return false;return localDate(x.follow_up_at)===new Date().toISOString().slice(0,10)}
  function renderStats(){
    const total=leads.length,active=leads.filter(x=>OPEN.includes(x.status)).length,overdue=leads.filter(isOverdue).length,pipe=leads.filter(x=>OPEN.includes(x.status)).reduce((n,x)=>n+Number(x.estimated_value||0),0);
    $("crmStats").innerHTML=[
      ["All leads",total,"Across every source"],
      ["Open pipeline",active,"Still in play"],
      ["Follow-ups overdue",overdue,"Needs attention"],
      ["Potential value",money(pipe),"Open opportunities"]
    ].map(([a,b,c])=>'<div class="stat"><strong>'+esc(b)+'</strong><span>'+esc(a)+' · '+esc(c)+'</span></div>').join("");
  }
  function filtered(){const q=$("crmSearch").value.trim().toLowerCase(),stage=$("crmFilter").value;return leads.filter(x=>(stage==="All"||x.status===stage)&&(!q||[x.name,x.email,x.company,x.service,x.assigned_to].some(v=>String(v||"").toLowerCase().includes(q))))}
  function renderBoard(){
    const list=filtered(),host=$("crmBoard");
    host.innerHTML=STATUSES.map(status=>{
      const cards=list.filter(x=>x.status===status);
      return '<section class="crm-lane" data-lane="'+esc(status)+'"><header><b>'+esc(status)+'</b><span>'+cards.length+'</span></header><div class="crm-lane__cards">'+(cards.length?cards.map(x=>{
        const due=isOverdue(x),dateText=x.follow_up_at?date(x.follow_up_at):"No follow-up";
        return '<button type="button" class="crm-card'+(due?' is-overdue':'')+'" data-lead="'+esc(x.id)+'" draggable="true"><span class="crm-card__top"><small>'+esc(x.source||"Website")+'</small><i>'+ (due?'OVERDUE':esc(dateText))+'</i></span><b>'+esc(x.name)+'</b><span class="crm-card__company">'+esc(x.company||x.email)+'</span><span class="crm-card__service">'+esc(x.service)+'</span><span class="crm-card__foot"><span>'+esc(x.assigned_to||"Unassigned")+'</span><strong>'+esc(money(x.estimated_value))+'</strong></span></button>'
      }).join(""):'<div class="crm-lane__empty">Drop a lead here</div>')+'</div></section>'
    }).join("");
    host.querySelectorAll("[data-lead]").forEach(card=>{
      card.addEventListener("click",()=>openLead(card.dataset.lead));
      card.addEventListener("dragstart",e=>{e.dataTransfer.setData("text/plain",card.dataset.lead);e.dataTransfer.effectAllowed="move";card.classList.add("is-dragging")});
      card.addEventListener("dragend",()=>card.classList.remove("is-dragging"));
    });
    host.querySelectorAll("[data-lane]").forEach(lane=>{
      lane.addEventListener("dragover",e=>{e.preventDefault();lane.classList.add("is-drop-target")});
      lane.addEventListener("dragleave",e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove("is-drop-target")});
      lane.addEventListener("drop",async e=>{e.preventDefault();lane.classList.remove("is-drop-target");const id=e.dataTransfer.getData("text/plain"),lead=leads.find(x=>x.id===id);if(!lead||lead.status===lane.dataset.lane)return;try{await api("/api/admin/crm",{method:"PATCH",body:JSON.stringify({id,status:lane.dataset.lane})});await load();if(selected&&selected.id===id)await openLead(id);msg("crmStatus","Lead moved to "+lane.dataset.lane+".",true)}catch(err){msg("crmStatus",err.message)}});
    });
    $("crmBoardEmpty").classList.toggle("hidden",list.length>0);
  }
  function renderFollowups(){
    const list=leads.filter(x=>x.follow_up_at&&OPEN.includes(x.status)).sort((a,b)=>new Date(a.follow_up_at)-new Date(b.follow_up_at)).slice(0,8);
    $("crmFollowups").innerHTML=list.length?list.map(x=>'<button type="button" class="crm-followup'+(isOverdue(x)?' overdue':'')+'" data-followup="'+esc(x.id)+'"><span><b>'+esc(x.name)+'</b><small>'+esc(x.assigned_to||"Unassigned")+' · '+esc(x.service)+'</small></span><strong>'+esc(date(x.follow_up_at))+'</strong></button>').join(""):'<div class="empty">No follow-ups scheduled. Add one to a lead to keep the conversation moving.</div>';
    $("crmFollowups").querySelectorAll("[data-followup]").forEach(b=>b.addEventListener("click",()=>openLead(b.dataset.followup)));
  }
  async function load(){
    $("crmBoard").innerHTML='<div class="empty">Loading the pipeline…</div>';
    try{const [d,e]=await Promise.all([api("/api/admin/crm"),api("/api/admin/employees")]);leads=d.leads||[];employees=e.employees||[];renderStats();renderBoard();renderFollowups();msg("crmStatus",leads.length+" leads in your shared pipeline.",true);if(selected){const exists=leads.find(x=>x.id===selected.id);if(exists)await openLead(exists.id);else closeDetail()}}
    catch(err){$("crmBoard").innerHTML='<div class="empty">'+esc(err.message)+'</div>';msg("crmStatus",err.message)}
  }
  function employeeOptions(value){return '<option value="">Unassigned</option>'+employees.filter(x=>x.status!=="Inactive").map(x=>'<option value="'+esc(x.name)+'" '+(x.name===value?'selected':'')+'>'+esc(x.name)+(x.designation?' · '+esc(x.designation):'')+'</option>').join("")}
  function closeDetail(){selected=null;activities=[];$("crmDetail").classList.add("hidden")}
  async function openLead(id){
    try{
      const d=await api("/api/admin/crm?id="+encodeURIComponent(id));selected=d.lead;activities=d.activities||[];
      const x=selected;
      $("crmDetailTitle").textContent=x.name;
      $("crmDetailMeta").textContent=[x.company,x.email,x.phone].filter(Boolean).join(" · ");
      $("crmDetailDescription").textContent=x.project_description||"No project description was provided.";
      $("crmLeadStatus").value=x.status||"New";
      $("crmLeadAssignee").innerHTML=employeeOptions(x.assigned_to||"");
      $("crmLeadFollowup").value=localDate(x.follow_up_at);
      $("crmLeadValue").value=x.estimated_value??"";
      $("crmLeadSource").value=x.source||"Website";
      $("crmLeadNotes").value=x.internal_notes||"";
      $("crmActivityBy").value=localStorage.getItem("broguys_crm_team_name")||"";
      $("crmActivityType").value="Call";$("crmActivityBody").value="";
      renderActivities();$("crmDetail").classList.remove("hidden");$("crmDetail").scrollIntoView({behavior:"smooth",block:"start"});
    }catch(e){msg("crmStatus",e.message)}
  }
  function renderActivities(){
    const host=$("crmTimeline");
    host.innerHTML=activities.length?activities.map(a=>'<article class="crm-activity"><span class="crm-activity__dot"></span><div><header><b>'+esc(a.activity_type)+'</b><small>'+esc(a.created_by)+' · '+esc(new Date(a.created_at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}))+'</small></header><p>'+esc(a.body)+'</p></div></article>').join(""):'<div class="empty">No activity logged yet. Add the first call, message or note.</div>';
  }
  async function saveLead(){
    if(!selected)return;
    const button=$("crmSaveLead");button.disabled=true;
    try{
      const payload={id:selected.id,status:$("crmLeadStatus").value,assigned_to:$("crmLeadAssignee").value,follow_up_at:$("crmLeadFollowup").value?new Date($("crmLeadFollowup").value+"T12:00:00").toISOString():null,estimated_value:$("crmLeadValue").value,source:$("crmLeadSource").value,internal_notes:$("crmLeadNotes").value};
      await api("/api/admin/crm",{method:"PATCH",body:JSON.stringify(payload)});
      await load();msg("crmDetailStatus","Lead details saved for the whole team.",true);
    }catch(e){msg("crmDetailStatus",e.message)}
    finally{button.disabled=false}
  }
  async function addActivity(){
    if(!selected)return;const body=$("crmActivityBody").value.trim();if(!body){msg("crmActivityStatus","Add a short note about the interaction.");return}
    const by=$("crmActivityBy").value.trim()||"The Broguys team";localStorage.setItem("broguys_crm_team_name",by);
    const button=$("crmAddActivity");button.disabled=true;
    try{const d=await api("/api/admin/crm?action=activity",{method:"POST",body:JSON.stringify({id:selected.id,activity_type:$("crmActivityType").value,body,created_by:by})});activities.unshift(d.activity);$("crmActivityBody").value="";renderActivities();msg("crmActivityStatus","Activity added to the shared timeline.",true)}
    catch(e){msg("crmActivityStatus",e.message)}
    finally{button.disabled=false}
  }
  function openNewLead(){ $("crmNewLeadForm").reset();$("crmNewLead").classList.remove("hidden");$("crmNewLead").scrollIntoView({behavior:"smooth",block:"start"}); }
  async function createLead(e){
    e.preventDefault();const button=$("crmCreateLead");button.disabled=true;
    const payload={name:$("crmNewName").value.trim(),email:$("crmNewEmail").value.trim(),company:$("crmNewCompany").value.trim(),service:$("crmNewService").value,project_description:$("crmNewDescription").value.trim(),source:$("crmNewSource").value};
    try{const d=await api("/api/admin/crm",{method:"POST",body:JSON.stringify(payload)});$("crmNewLead").classList.add("hidden");await load();await openLead(d.lead.id);msg("crmStatus","New lead added to the shared pipeline.",true)}
    catch(err){msg("crmNewLeadStatus",err.message)}
    finally{button.disabled=false}
  }
  function init(){
    if(!$("crmTab"))return;
    $("crmRefresh").addEventListener("click",load);$("crmSearch").addEventListener("input",renderBoard);$("crmFilter").addEventListener("change",renderBoard);
    $("crmNewButton").addEventListener("click",openNewLead);$("crmNewCancel").addEventListener("click",()=>$("crmNewLead").classList.add("hidden"));
    $("crmNewLeadForm").addEventListener("submit",createLead);$("crmSaveLead").addEventListener("click",saveLead);$("crmCloseDetail").addEventListener("click",closeDetail);$("crmAddActivity").addEventListener("click",addActivity);
    window.loadCRM=load;
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();