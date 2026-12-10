"use strict";
const moods=["Very low","Low","Okay","Good","Very good"];
const energies=["Low","Medium","High"];
const preferences=["Weekday morning","Weekday afternoon","No preference","Choose a date and time"];
const dateText = (iso,weekday=false) => new Intl.DateTimeFormat("en-GB",{
  ...(weekday?{weekday:"long"}:{}),day:"numeric",month:weekday?"long":"short",...(weekday?{}:{year:"numeric"})
}).format(new Date(iso+"T12:00:00"));
const dateTime = (date,time) => dateText(date)+" • "+time+" MYT";
const newDraft = () => ({email:"student@example.com",preference:"Weekday afternoon",date:"2026-11-09",time:"14:00",reason:"",attached:null,consent:false});
const newMood = () => ({mood:"Low",energy:"Low",note:"",editId:null});
const newOffer = () => ({date:"2026-11-09",time:"14:00",location:"Counselling Centre • B1-110",note:""});
const seed = [
  {id:2,date:"2026-11-06",mood:"Low",energy:"Low",note:"Assignment deadline"},
  {id:1,date:"2026-11-05",mood:"Okay",energy:"Medium",note:""}
];
let entries=seed.map(e=>({...e})), draft=newDraft(), mood=newMood(), offer=newOffer();
let request=null, nextRequest=14, nextEntry=3, pageOffset=0, selection=2;
let screen="B1", staff=false, filter="pending", failNext=false, shareFrom="B3", saved=false;
let pendingSend=false, sendTimer;
const session=Date.now();
const active=()=>request && request.status!=="Cancelled";
const summary=e=>e.mood+" mood • "+e.energy+" energy";
const timing=d=>d.preference===preferences[3]?dateTime(d.date,d.time):d.preference;
const statusName={pending:"Awaiting centre review",offered:"Appointment offered",confirmed:"Appointment confirmed",Cancelled:"Cancelled"};
function safeScreen(target) {
  if(target==="B6")return target;
  if(staff) return target==="C2" && request?.status==="pending"?"C2":"C1";
  if(target.startsWith("C"))return "B1";
  if(target==="S2" && request?.status!=="offered")return request?"B4":"B1";
  if(target==="B4" && request?.status==="offered")return "S2";
  if(["B2","B3","S3","B8"].includes(target) && active())return request.status==="offered"?"S2":"B4";
  return target;
}
function navigate(target,{replace=false,root=false,roleChange=false}={}) {
  if(pendingSend)return;
  closeSheet();
  target=safeScreen(target);
  const current=history.state;
  if(!root && !roleChange && target===current?.previous){history.back();return;}
  const previous=root||roleChange?null:replace||target===screen?current?.previous:screen;
  const state={session,target,staff,previous,shareFrom,draftId:nextRequest};
  if(root||replace||(!roleChange && target===screen))history.replaceState(state,"","");
  else history.pushState(state,"","");
  screen=target;render();
}
function back() {
  if(history.state?.previous)history.back();else navigate(staff?"C1":"B1",{root:true});
}
window.addEventListener("popstate",e=>{
  closeSheet();
  if(pendingSend){clearTimeout(sendTimer);pendingSend=false;byId("phone").inert=false;}
  const state=e.state;
  if(state?.session!==session){
    screen=staff?"C1":"B1";render();return;
  }
  staff=state.staff;shareFrom=state.shareFrom;
  const oldDraft=state.draftId!==nextRequest && ["B2","B3","B8","S3"].includes(state.target);
  screen=safeScreen(oldDraft?requestRoute():state.target);render();
});
function switchRole() {
  if(pendingSend)return;
  staff=!staff;filter=request?.status==="confirmed"?"scheduled":"pending";
  navigate(staff?"C1":request?requestRoute():"B1",{roleChange:true});
}
function requestRoute(){return request?.status==="offered"?"S2":"B4";}
function startRequest(){
  if(active()){navigate(requestRoute());return;}
  navigate("B2");
}
function startMood(){
  if(mood.editId!==null)mood=newMood();
  navigate("B5");
}
function privacy(){
  dialog("Who sees my request?",["The campus counselling team handling the request sees your contact, timing, optional reason and any entry you explicitly attach.","Other mood entries stay private. Safety and service rules may limit confidentiality. This classroom demo keeps its data in this tab until you refresh."]);
}
function service(){
  dialog("Counselling team",["Licensed campus counsellors offer free individual and group support at B1-110 during office hours.","The design lists the team as the available provider. Choose the team to request a consultation."],[],[
    {name:"Choose campus counselling team",run:()=>{draft.teamChosen=true;startRequest();}},{name:"Back"}
  ]);
}
function chooseTime(){
  dialog("Preferred time",["Choose a preference for the centre to review."],[
    {key:"preference",label:"Time preference",options:preferences,value:draft.preference}
  ],[{name:"Use preference",run:v=>{
    if(v.preference!==preferences[3]){draft.preference=v.preference;render(false);return;}
    dialog("Preferred date and time",["Campus time (MYT). The centre reviews your preference before offering an appointment."],[
      {key:"date",label:"Preferred date",type:"date",value:draft.date,required:true},
      {key:"time",label:"Preferred time",type:"time",value:draft.time,required:true}
    ],[{name:"Use date and time",validate:true,run:values=>{Object.assign(draft,values,{preference:v.preference});render(false);}},{name:"Cancel"}]);
  }},{name:"Cancel"}]);
}
function saveMood(){
  const entry={id:mood.editId??nextEntry++,date:mood.editId?entries.find(e=>e.id===mood.editId).date:"2026-11-06",mood:mood.mood,energy:mood.energy,note:mood.note};
  if(mood.editId)entries[entries.findIndex(e=>e.id===mood.editId)]=entry;
  else entries.unshift(entry);
  mood=newMood();pageOffset=0;saved=true;navigate("B7",{replace:true});announce("Entry saved privately.");
}
function shareStart(from) {
  if(active()){
    dialog("Request already sent",["Sharing choices are fixed for this request. Your other entries remain private."],[],[{name:"View request",run:()=>navigate(requestRoute())},{name:"Back"}]);return;
  }
  selection=draft.attached?.id??entries[0].id;shareFrom=from;navigate("B8");
}
function submitted(){
  if(active()||pendingSend)return;
  if(!draft.consent){
    if(!svgText(30,663))caption(30,663,"Read and acknowledge the privacy information.",13,"#a23740");
    announce("Please acknowledge the privacy information.");return;
  }
  pendingSend=true;byId("phone").inert=true;label(195,787,"Sending…");announce("Sending demo request.");
  sendTimer=setTimeout(()=>{
    pendingSend=false;byId("phone").inert=false;
    if(failNext){failNext=false;navigate("S3",{replace:true});return;}
    request={...draft,attached:draft.attached?{...draft.attached}:null,id:"CW-"+String(nextRequest++).padStart(3,"0"),status:"pending"};
    offer=newOffer();
    if(draft.preference===preferences[3])Object.assign(offer,{date:draft.date,time:draft.time});
    if(draft.preference===preferences[0])offer.time="09:00";
    draft=newDraft();navigate("B4",{root:true});announce("Request received. Awaiting centre review.");
  },300);
}
function cancelRequest(){
  dialog("Cancel this request?",[request.status==="confirmed"?"This will cancel the confirmed demo appointment.":"This will close the request and withdraw any outstanding offer."],[],[
    {name:"Keep request"},{name:"Cancel request",run:()=>{
      request.status="Cancelled";request.appointment=null;
      navigate("B4",{root:true});announce("Request cancelled.");
    }}
  ]);
}
function requestDetails(){
  const lines=[request.id+" • "+statusName[request.status],"Campus counselling team","Contact: "+request.email,"Preferred: "+timing(request),"Reason: "+(request.reason||"Not provided"),"Mood history: "+(request.attached?"One entry attached":"Not shared")];
  if(request.attached)lines.push(dateText(request.attached.date)+" • "+summary(request.attached),request.attached.note||"No note added");
  if(request.appointment)lines.push("Appointment details: "+dateTime(request.appointment.date,request.appointment.time),request.appointment.location,request.appointment.note||"");
  const actions=[{name:"Done"}];
  if(!staff && active())actions.push({name:"Cancel request",run:cancelRequest});
  dialog("Request details",lines.filter(Boolean),[],actions);
}
function addNavigation(names,actions) {
  names.forEach((n,i)=>hit(n+" tab",48+98*i,742,98,68,actions[i]));
}
function render(focus=true){
  phoneScreen.innerHTML=screens[screen];
  layer=phoneScreen.querySelector("g[clip-path]");
  hits=svgNode("g",{"aria-label":"Screen controls"});
  byId("role").textContent=staff?"Student view":"Counsellor view";
  const title=layer.querySelector('text[y="160"]').textContent;
  byId("heading").textContent=(staff?"Counsellor":"Student")+" · "+title;
  if(!["B1","C1"].includes(screen))hit("Back",25,72,49,51,back);
  hit("SOS / Help",260,73,106,48,()=>screen==="B6"?dialog("Urgent help",["Choose either call button to preview its simulated outcome."]):navigate("B6"));
  handlers[screen]();
  if(["B1","B4","B7"].includes(screen))addNavigation(["Support","Check-in","Requests"],[
    ()=>navigate("B1"),()=>saved||screen==="B7"?navigate("B7"):startMood(),()=>navigate(requestRoute())]);
  if(screen==="C1")addNavigation(["Requests","Schedule","Account"],[
    ()=>{filter="pending";render();},()=>{filter="scheduled";render();},
    ()=>dialog("Counsellor account",["Alex • Illustrative counsellor persona","Classroom role switch. The counsellor view shows only the information sent with a request."],[],[{name:"Return to student view",run:switchRole},{name:"Done"}])]);
  // Keep hit targets and embedded form controls on top of the screen artwork.
  layer.append(hits);
  // Reinforce bold labels without making the small text too heavy.
  for(const text of layer.querySelectorAll('text[font-weight="700"],text[font-weight="600"]')){
    text.setAttribute("stroke",text.getAttribute("fill"));
    text.setAttribute("stroke-width",text.getAttribute("font-weight")==="700"?"0.035em":"0.017em");
    text.setAttribute("stroke-linejoin","round");
    text.setAttribute("paint-order","stroke");
  }
  if(focus)byId("heading").focus({preventScroll:true});
}
function dock(name,run){hit(name,32,751,326,62,run);}
function home(){
  hit("Talk to a counsellor",28,250,334,88,service);
  hit("Check a request",28,339,334,86,()=>navigate(requestRoute()));
  hit("Request counselling",32,448,326,60,startRequest);
  hit("Mood and energy",28,578,334,119,startMood);
}
function contact(){
  if(draft.teamChosen)label(82,261,"Counselling team  ✓");
  hit("Counselling team details",28,225,334,145,service);
  hit("Who sees my request?",28,377,334,45,privacy);
  const input=inlineEmail(draft.email,v=>{draft.email=v;label(45,522,"Used by the centre to reply.").setAttribute("fill","#6E6E73");});
  label(45,602,timing(draft),298);
  hit("Preferred time",28,571,334,50,chooseTime);
  label(30,654,draft.reason?"Edit reason for visit >":"Reason for visit (optional) >");
  hit("Reason for visit",28,628,334,44,()=>editNote("Reason for visit (optional)",draft.reason,v=>draft.reason=v));
  dock("Continue to review",()=>{
    if(!input.validity.valid){
      label(45,522,input.value?"Enter a valid email address.":"Enter a contact email address.").setAttribute("fill","#a23740");input.focus();announce("Enter a valid contact email address.");return;
    }
    draft.email=input.value.trim();navigate("B3");
  });
}
function review(){
  label(46,306,draft.email,296);label(46,353,timing(draft),296);label(46,379,"Reason: "+(draft.reason||"Not provided"),296);
  hit("Edit contact and timing",28,250,334,173,()=>navigate("B2",{replace:true}));
  label(84,505,draft.attached?"1 entry attached • Review selection":"Not shared • Choose entries");
  hit("Mood sharing",28,446,334,85,()=>shareStart("B3"));
  hit("Confidentiality and limits",28,540,334,47,privacy);
  const check=layer.querySelector('circle[cx="40"][cy="685"]');
  check.setAttribute("fill",draft.consent?blue:"white");check.setAttribute("stroke",blue);
  label(40,690,draft.consent?"✓":"");
  hit("Privacy acknowledgement",28,661,334,48,()=>{draft.consent=!draft.consent;rerenderFocus("Privacy acknowledgement");},{role:"checkbox","aria-checked":draft.consent});
  dock("Send request",submitted);
}
function checkin(){
  moods.forEach((m,i)=>{
    const y=250+i*50,checked=m===mood.mood;
    svgText(46,y+31).setAttribute("font-weight",checked?600:400);
    const circle=layer.querySelector('circle[cy="'+(y+25)+'"]');
    circle.setAttribute("fill",checked?blue:"none");circle.setAttribute("stroke",checked?blue:"#a9abb1");
    if(i===1)label(330,330,"");
    if(checked){
      const mark=caption(330,y+30,"✓",13,"white");mark.setAttribute("text-anchor","middle");
    }
    hit("Mood "+m,28,y,334,50,()=>{mood.mood=m;rerenderFocus("Mood "+m);},{"aria-pressed":checked});
  });
  const pill=layer.querySelector('rect[y="562"]');
  pill.setAttribute("x",31+110*energies.indexOf(mood.energy));
  energies.forEach((e,i)=>{
    const checked=mood.energy===e;
    svgText(85+110*i,592).setAttribute("fill",checked?blue:"#09090b");
    hit("Energy "+e,29+110*i,558,110,55,()=>{mood.energy=e;rerenderFocus("Energy "+e);},{"aria-pressed":checked});
  });
  label(30,653,mood.note?"Edit context or note >":"Add context or note (optional) >");
  hit("Optional note",28,627,334,46,()=>editNote("Optional note",mood.note,v=>mood.note=v));
  dock("Save and view entry",saveMood);
}
function historyView(){
  label(74,244,saved?"Entry saved • Edit last entry":"Edit last entry",182);
  hit("Edit last entry",28,216,222,48,()=>{mood={...entries[0],editId:entries[0].id};navigate("B5");});
  caption(259,244,"New entry",14);hit("New entry",250,216,110,48,()=>{mood=newMood();navigate("B5");});
  for(let i=0;i<2;i++){
    const e=entries[pageOffset+i];const ys=i?[472,502,530]:[349,380,408];
    label(46,ys[0],e?dateText(e.date,true):"");label(46,ys[1],e?summary(e):"");label(46,ys[2],e?e.note||"No note added":"",296);
    if(e)hit("View entry "+(pageOffset+i+1),28,i?438:314,334,122,()=>dialog(dateText(e.date,true),[summary(e),e.note||"No note added"]));
  }
  if(entries.length>2){
    if(pageOffset){caption(40,587,"‹ Newer");hit("Newer entries",28,562,130,37,()=>{pageOffset-=2;render(false);});}
    if(pageOffset+2<entries.length){caption(273,587,"Older ›");hit("Older entries",249,562,110,37,()=>{pageOffset+=2;render(false);});}
  }
  hit("Choose entries to share",28,646,334,56,()=>shareStart("B7"));
}
function sharing(){
  const entry=entries.find(e=>e.id===selection)??entries[0];
  label(84,286,dateText(entry.date),244);label(46,327,summary(entry));
  const note=entry.note||"No note added";
  const noteLine=label(46,355,"Note: "+note,296);
  if(noteLine.textContent!=="Note: "+note){
    label(46,355,"Read full note: "+note,282).setAttribute("fill",blue);
    caption(336,355,">",13);
    hit("Read selected entry note",28,334,334,31,()=>dialog("Selected entry note",[note]));
  }
  hit("Change selected entry",28,365,334,32,()=>{
    const options=entries.map(e=>({value:String(e.id),label:dateText(e.date)+" · "+summary(e)+(e.note?" · "+e.note:"")}));
    dialog("Choose one entry",[],[{key:"entry",label:"Private entries",options,value:String(entry.id)}],[{name:"Preview entry",run:v=>{selection=Number(v.entry);render(false);}},{name:"Back"}]);
  });
  hit("Back without sharing",28,681,334,44,()=>{draft.attached=null;navigate(shareFrom,{replace:true});});
  dock("Attach selected entry",()=>{draft.attached={...entry};navigate(shareFrom==="B3"?"B3":"B2",{replace:true});announce("Entry attached to draft. It will be shared when you send the request.");});
}
function urgent(){
  label(30,657,"Classroom simulation only.");label(30,676,"These buttons preview a call. No calls, alerts");label(30,695,"or location data are sent.");
  function preview(service,number){dialog("Simulated call",[service+"\n"+number,"This is a classroom preview. No call was placed and nobody was notified."],[],[{name:"Return to urgent help"}]);}
  hit("Simulate call to 999",32,347,326,60,()=>preview("Emergency services","999"));
  hit("Simulate call to campus security",32,561,326,60,()=>preview("XMUM campus security","+60 19-348 9999"));
}

