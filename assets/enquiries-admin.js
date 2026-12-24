(function(){
  const $=id=>document.getElementById(id);
  let rows=[],selected=null;
  const escapeHTML=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  async function api(url,opt={}){
    const r=await fetch(url,{credentials:"same-origin",...opt,headers:{"Content-Type":"application/json",...(opt.headers||{})}});
    const d=await r.json().catch(()=>({error:"Unexpected response"}));
    if(!r.ok)throw new Error(d.error||"Request failed");
    return d;
  }
  function message(text,ok=false){$("enquiryStatus").textContent=text;$("enquiryStatus").className="status "+(ok?"good":"bad");}
  function date(value){try{return new Date(value).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"});}catch{return value||"";}}
  function stats(){
    const counts=["New","Contacted","In Discussion","Converted","Lost"].map(s=>[s,rows.filter(r=>r.status===s).length]);
    $("enquiryStats").innerHTML=counts.map(([label,count])=>'<div class="stat"><strong>'+count+'</strong><span>'+label+'</span></div>').join("");
  }
  function render(){
    const filter=$("enquiryFilter").value;
    const list=rows.filter(r=>filter==="All"||r.status===filter);
    const host=$("enquiryList");
    if(!list.length){host.innerHTML='<div class="empty">No enquiries in this view yet.</div>';return;}
    host.innerHTML=list.map(r=>'<button type="button" class="panel enquiry-row" data-id="'+escapeHTML(r.id)+'" style="display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;text-align:left;margin:10px 0;color:inherit"><span><b>'+escapeHTML(r.name)+'</b><br><small>'+escapeHTML(r.company||r.email)+'</small></span><span>'+escapeHTML(r.service)+'<br><small>'+escapeHTML(date(r.created_at))+'</small></span><span class="badge">'+escapeHTML(r.status)+'</span></button>').join("");
    host.querySelectorAll("[data-id]").forEach(btn=>btn.addEventListener("click",()=>openDetail(btn.dataset.id)));
  }
  function openDetail(id){
    selected=rows.find(r=>r.id===id);if(!selected)return;
    $("enquiryDetailTitle").textContent=selected.name;
    $("enquiryDetailBody").innerHTML='<div class="fields-grid"><div><b>Email</b><p>'+escapeHTML(selected.email)+'</p></div><div><b>Company</b><p>'+escapeHTML(selected.company||"—")+'</p></div><div><b>Service</b><p>'+escapeHTML(selected.service)+'</p></div><div><b>Received</b><p>'+escapeHTML(date(selected.created_at))+'</p></div></div><div class="field"><b>Project description</b><p style="white-space:pre-wrap;margin-top:8px">'+escapeHTML(selected.project_description||"No description provided.")+'</p></div>';
    $("enquiryDetailStatus").value=selected.status||"New";
    $("enquiryNotes").value=selected.internal_notes||"";
    $("enquiryDetail").classList.remove("hidden");
    $("enquiryDetail").scrollIntoView({behavior:"smooth",block:"start"});
  }
  async function load(){
    $("enquiryList").innerHTML='<div class="empty">Loading enquiries…</div>';
    try{const d=await api("/api/admin/enquiries");rows=d.enquiries||[];stats();render();message(rows.length+" enquiries loaded.",true);}
    catch(e){$("enquiryList").innerHTML='<div class="empty">'+escapeHTML(e.message)+'</div>';message(e.message);}
  }
  async function save(){
    if(!selected)return;
    $("saveEnquiry").disabled=true;
    try{
      const d=await api("/api/admin/enquiries",{method:"PATCH",body:JSON.stringify({id:selected.id,status:$("enquiryDetailStatus").value,internal_notes:$("enquiryNotes").value})});
      const i=rows.findIndex(r=>r.id===selected.id);if(i>=0)rows[i]=d.enquiry;selected=d.enquiry;stats();render();openDetail(selected.id);
      $("enquiryDetailStatusMsg").textContent="Enquiry updated."; $("enquiryDetailStatusMsg").className="status good";
    }catch(e){$("enquiryDetailStatusMsg").textContent=e.message;$("enquiryDetailStatusMsg").className="status bad";}
    finally{$("saveEnquiry").disabled=false;}
  }
  window.loadEnquiries=load;
  document.addEventListener("DOMContentLoaded",()=>{
    $("refreshEnquiries").addEventListener("click",load);
    $("dedupeEnquiries").addEventListener("click",async()=>{
      if(!confirm("Remove only exact duplicate enquiries? The newest copy will be kept. Different enquiries from the same person will remain."))return;
      const btn=$("dedupeEnquiries");btn.disabled=true;message("Checking and removing exact duplicates…");
      try{const result=await api("/api/admin/enquiries?action=deduplicate",{method:"POST",body:JSON.stringify({})});await load();message(result.removed+" duplicate entr"+(result.removed===1?"y":"ies")+" removed. Newest copies kept.",true);}
      catch(e){message(e.message)}finally{btn.disabled=false}
    });
    $("enquiryFilter").addEventListener("change",render);
    $("closeEnquiry").addEventListener("click",()=>$("enquiryDetail").classList.add("hidden"));
    $("saveEnquiry").addEventListener("click",save);
  });
})();