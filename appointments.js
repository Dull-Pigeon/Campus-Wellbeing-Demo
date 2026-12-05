"use strict";
function requestView(){
  const status=request?.status;
  const confirmed=status==="confirmed",cancelled=status==="Cancelled";
  label(28,184,request?request.id+" • "+(status==="pending"?"Request received":statusName[status]):"Your consultation requests");
  label(87,260,request?statusName[status]:"No requests yet");
  label(46,302,confirmed?"Your appointment is confirmed.":cancelled?"This request has been closed.":request?"No appointment is confirmed yet.":"Request support when you are ready.",296);
  label(46,331,confirmed?request.appointment.location:cancelled?"No appointment is scheduled.":request?"The centre will propose an":"Free campus counselling is available.",296);
  label(46,350,status==="pending"?"appointment.":"");
  label(46,461,confirmed?"Confirmed date and time":cancelled?"Appointment":"Preferred time");
  label(46,488,confirmed?dateTime(request.appointment.date,request.appointment.time):cancelled?"None scheduled":request?timing(request):"—",296);
  label(337,545,request?.attached?"1 shared entry":"Not shared");
  label(30,609,confirmed?"View the details of your appointment.":cancelled?"You can make a new request.":request?"Check Requests for updates.":"Start from Request counselling.");
  label(30,635,status==="pending"?"Response times may vary.":"");
  const action=!request||cancelled?"Request counselling":"View or cancel request";
  label(195,696,action);
  hit(action,28,661,334,56,!request||cancelled?startRequest:requestDetails);
  if(request)hit("Request details",28,428,334,145,requestDetails);
}
function staffQueue(){
  const scheduled=filter==="scheduled";
  const open=active() && request.status!=="confirmed";
  const match=scheduled?request?.status==="confirmed":open;
  label(111,257,"Open requests "+(open?1:0)).setAttribute("fill",scheduled?"#6e6e73":blue);
  label(276,257,"Scheduled "+(request?.status==="confirmed"?1:0)).setAttribute("fill",scheduled?blue:"#6e6e73");
  hit("Open requests",28,225,167,50,()=>{filter="pending";render(false);},{"aria-pressed":!scheduled});
  hit("Scheduled appointments",195,225,167,50,()=>{filter="scheduled";render(false);},{"aria-pressed":scheduled});
  if(scheduled){
    layer.querySelector('rect[y="748"]').setAttribute("x","152");
    [97,195].forEach((x,i)=>{
      svgText(x,795).setAttribute("fill",i?blue:"#09090b");
      layer.querySelector('g[transform="translate('+(x-12)+' 753)"]').setAttribute("stroke",i?blue:"#09090b");
    });
  }
  label(46,339,match?request.id+" • Arthor":scheduled?"No scheduled appointments":"No open requests",296);
  label(46,371,match?statusName[request.status]:scheduled?"Accepted offers appear here.":"Student requests appear here.");
  label(46,399,match?(scheduled?dateTime(request.appointment.date,request.appointment.time):"Preferred: "+timing(request)):"",296);
  label(46,427,match?"Mood history: "+(request.attached?"1 shared entry":"Not shared"):"");
  const action=!match?"Return to student view":request.status==="pending"?"Review "+request.id:"View details";
  label(195,508,action);
  hit(action,32,473,326,60,!match?switchRole:request.status==="pending"?()=>navigate("C2"):requestDetails);
  if(match)hit("Open request details",28,302,334,147,requestDetails);
  layer.querySelector('rect[y="560"]').remove();label(46,591,"");label(46,617,"");
}
function staffOffer(){
  label(28,184,request.id+" • Arthor • Demo request");
  label(46,282,"Contact, timing and optional reason.");
  label(46,302,(request.attached?"1 shared mood entry":"No mood entries shared")+" • Details >");
  hit("Shared request information",28,225,334,110,requestDetails);
  label(45,427,dateTime(offer.date,offer.time),298);
  hit("Proposed date and time",28,397,334,48,()=>{
    dialog("Proposed appointment",["Campus time (MYT)"],[
      {key:"date",label:"Appointment date",type:"date",value:offer.date,required:true},
      {key:"time",label:"Appointment time",type:"time",value:offer.time,required:true}
    ],[{name:"Use date and time",validate:true,run:v=>{Object.assign(offer,v);render(false);}},{name:"Cancel"}]);
  });
  label(45,526,offer.location,298);
  hit("Location",28,496,334,48,()=>{
    dialog("Appointment location",[],[{key:"location",label:"Location",value:offer.location,required:true,maxLength:90}],
      [{name:"Save location",validate:true,run:v=>{if(v.location)offer.location=v.location;render(false);}},{name:"Cancel"}]);
  });
  if(offer.note)label(30,593,"Edit student-facing note >");
  hit("Student-facing note",28,563,334,49,()=>editNote("Student-facing note",offer.note,v=>offer.note=v));
  dock("Review and send offer",()=>{
    dialog("Review appointment offer",["For Arthor • "+request.email,dateTime(offer.date,offer.time),offer.location,offer.note||"No additional note."],[],[
      {name:"Send demo offer",run:()=>{
        request.appointment={...offer};request.status="offered";navigate("C1",{root:true});
        dialog("Offer sent",[request.id+" • Awaiting the student's response."],[],[{name:"View as student",run:switchRole},{name:"Stay in counsellor view"}]);
      }},{name:"Back to edit"}
    ]);
  });
}
function studentOffer(){
  const appt=request.appointment;
  label(28,184,request.id+" • Campus counselling team");
  label(46,396,dateTime(appt.date,appt.time));
  label(46,416,appt.location,296);
  label(46,436,request.id+" • View details >");
  hit("Appointment details",28,339,334,140,requestDetails);
  if(appt.note){caption(46,465,"Read counsellor note >",13);}
  hit("Ask for another time",28,609,334,56,()=>{
    dialog("Ask for another time",["Choose a new preference for the counselling team."],[
      {key:"date",label:"Preferred date",type:"date",value:appt.date,required:true},
      {key:"time",label:"Preferred time",type:"time",value:appt.time,required:true}
    ],[{name:"Send new preference",validate:true,run:v=>{
      Object.assign(request,v,{preference:preferences[3],status:"pending",appointment:null});
      Object.assign(offer,v);navigate("B4",{root:true});announce("New preference sent for review.");
    }},{name:"Keep offer"}]);
  });
  hit("Cancel request",28,674,334,49,cancelRequest);
  dock("Accept appointment",()=>{request.status="confirmed";navigate("B4",{root:true});announce("Appointment confirmed.");});
}
function failed(){
  label(46,282,"Your draft is still available.");label(46,302,"");label(46,322,"The demo interrupted this attempt.");label(46,342,"Retry to send the same request.");
  label(30,565,"You can review the draft or try again.");label(30,586,"");
  hit("Back to edit",28,672,334,51,()=>navigate("B3",{replace:true}));
  dock("Retry sending",submitted);
}
const handlers={B1:home,B2:contact,B3:review,B4:requestView,B5:checkin,B6:urgent,B7:historyView,B8:sharing,C1:staffQueue,C2:staffOffer,S2:studentOffer,S3:failed};
byId("role").onclick=switchRole;
byId("options").onclick=()=>{
  if(pendingSend)return;
  dialog("Classroom demo",["The scenario begins on Friday 6 November 2026. Use example details. Refreshing this tab restores the starting state."],[],[
    {name:failNext?"Disable simulated send failure":"Simulate one send failure",run:()=>{failNext=!failNext;announce(failNext?"Next request will show a simulated interruption.":"Normal sending restored.");}},
    {name:"Reset demo",run:()=>dialog("Reset classroom demo?",["This will clear this tab’s check-ins, draft and appointment, and restore the two example mood entries."],[],[
      {name:"Reset demo",run:()=>location.reload()},{name:"Keep session"}],{demo:true})},{name:"Close"}
  ],{demo:true});
};
const start=()=>navigate("B1",{root:true});
Promise.all([document.fonts.load('400 14px "PingFang SC Regular"'),document.fonts.load('600 14px "PingFang SC Medium"'),document.fonts.load('700 14px "PingFang SC Bold"')]).then(start,start);

