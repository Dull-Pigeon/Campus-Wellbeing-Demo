"use strict";
const byId = id => document.getElementById(id);
const svgNS = "http://www.w3.org/2000/svg";
const blue = "#007AFF";
let layer;
let hits;
function svgNode(kind, attrs, parent = layer) {
  const node = document.createElementNS(svgNS, kind);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}
function svgText(x, y) {
  return layer.querySelector('text[x="' + x + '"][y="' + y + '"]');
}
function label(x, y, value, width) {
  const node = svgText(x,y);
  if (!node) throw new Error("Missing SVG label at " + x + ", " + y);
  node.textContent = value;
  if (width) {
    while (node.getComputedTextLength() > width && node.textContent.length > 2)
      node.textContent = node.textContent.replace(/…$/u,"").slice(0,-1) + "…";
  }
  return node;
}
function caption(x,y,value,size=14,color=blue) {
  const node = svgNode("text",{x,y,fill:color,"font-family":"PingFang SC Medium, Arial, sans-serif","font-size":size,"font-weight":600});
  node.textContent = value;
  return node;
}
function hit(name,x,y,w,h,action,attributes={}) {
  const control=svgNode("rect",{x,y,width:w,height:h,rx:Math.min(16,h/2),class:"hit",role:"button",tabindex:0,"aria-label":name,...attributes},hits);
  control.addEventListener("click",()=>{
    control.focus({preventScroll:true});
    action();
  });
  control.addEventListener("keydown",event=>{
    if (event.key==="Enter" || event.key===" ") {event.preventDefault();action();}
  });
  return control;
}
function inlineEmail(value,change) {
  label(45,482,"");
  const wrapper=svgNode("foreignObject",{x:28,y:452,width:334,height:48},hits);
  const input=document.createElement("input");
  Object.assign(input,{type:"email",className:"field",value,placeholder:"student@example.com",maxLength:100,autocomplete:"off",spellcheck:false});
  input.id="contact";
  input.setAttribute("aria-label","Contact email (required)");
  input.required=true;
  input.addEventListener("input",()=>change(input.value));
  wrapper.append(input);
  return input;
}
function announce(message) {byId("announcement").textContent=message;}
function rerenderFocus(name) {
  render(false);
  [...hits.children].find(n=>n.getAttribute("aria-label")===name)?.focus();
}
const sheet=byId("sheet");
const appOverlay=byId("app-overlay");
const phoneScreen=byId("phone-screen");
let dialogOrigin;
function restoreDialogFocus() {
  const origin=dialogOrigin;
  dialogOrigin=null;
  if(!origin || origin.page!==byId("heading").textContent)return;
  const replacement=origin.control?.id?byId(origin.control.id):
    [...(hits?.children??[])].find(node=>origin.name && node.getAttribute("aria-label")===origin.name);
  const target=origin.control?.isConnected?origin.control:replacement??byId("heading");
  target.focus({preventScroll:true});
}
function closeSheet(restore=true) {
  if(!sheet.open)return;
  sheet.close();
  appOverlay.hidden=true;
  phoneScreen.inert=false;
  if(restore)restoreDialogFocus();
}
sheet.addEventListener("cancel",event=>{event.preventDefault();closeSheet();});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape" && sheet.open && sheet.parentElement===appOverlay){
    event.preventDefault();
    closeSheet();
  }
});
function dialog(title,lines=[],fields=[],actions=[],{demo=false}={}) {
  const page=byId("heading").textContent;
  const opener=document.activeElement;
  closeSheet(false);
  if(!dialogOrigin || dialogOrigin.page!==page || opener.closest(".demo-tools")){
    dialogOrigin={page,control:opener,name:opener.getAttribute("aria-label")};
  }
  (demo?byId("demo-overlay"):appOverlay).append(sheet);
  byId("sheet-title").textContent=title;
  const body=byId("sheet-body"),footer=byId("sheet-actions");
  body.replaceChildren();footer.replaceChildren();
  for(const line of lines) {
    const p=document.createElement("p");p.textContent=line;body.append(p);
  }
  const controls={};
  for(const spec of fields) {
    if(spec.options){
      const group=document.createElement("fieldset");
      const legend=document.createElement("legend");
      legend.textContent=spec.label;group.append(legend);
      for(const item of spec.options){
        const row=document.createElement("label");
        row.className="option";
        const radio=document.createElement("input");
        Object.assign(radio,{type:"radio",name:spec.key,value:item.value??item,checked:(item.value??item)===spec.value});
        const text=document.createElement("span");
        text.textContent=item.label??item;
        row.append(radio,text);group.append(row);
      }
      controls[spec.key]={element:group,read:()=>group.querySelector(":checked").value};
      body.append(group);
      continue;
    }
    const wrapper=document.createElement("label");wrapper.textContent=spec.label;
    const el=document.createElement(spec.type==="textarea"?"textarea":"input");
    const format=spec.type==="date"?"YYYY-MM-DD":spec.type==="time"?"HH:MM (24-hour)":"";
    if(format){
      wrapper.textContent+=" ("+format+")";
      el.setAttribute("aria-label",spec.label);
      el.setAttribute("aria-description",format);
      el.placeholder=format;el.spellcheck=false;
      el.maxLength=spec.type==="date"?10:5;
    }
    el.value=spec.value??"";el.required=!!spec.required;
    if(spec.maxLength) el.maxLength=spec.maxLength;
    controls[spec.key]={element:el,read:()=>el.value.trim(),format,label:spec.label,type:spec.type};
    wrapper.append(el);body.append(wrapper);
  }
  const error=document.createElement("p");
  error.className="form-error";error.id="sheet-error";error.setAttribute("role","alert");
  error.hidden=true;body.append(error);
  function clearError(){
    error.hidden=true;error.textContent="";
    const invalid=body.querySelector('[aria-invalid="true"]');
    invalid?.removeAttribute("aria-invalid");
    invalid?.removeAttribute("aria-describedby");
  }
  body.oninput=clearError;
  const buttons=actions.length?actions:[{name:"Done"}];
  function invoke(action) {
    const values=Object.fromEntries(Object.entries(controls).map(([key,field])=>[key,field.read()]));
    if(action.validate){
      clearError();
      for(const [key,{element,format,label,type}] of Object.entries(controls)){
        const value=values[key];
        let invalid=element.required && !value;
        if(format && value){
          const parsed=document.createElement("input");
          parsed.type=type;parsed.value=value;
          const pattern=type==="date"?/^\d{4}-\d{2}-\d{2}$/:/^\d{2}:\d{2}$/;
          invalid=!pattern.test(value)||!parsed.value;
        }
        if(!invalid)continue;
        error.hidden=false;
        error.textContent="Enter "+label.toLowerCase()+(format?" in "+format+" format.":".");
        element.setAttribute("aria-invalid","true");
        element.setAttribute("aria-describedby",error.id);
        element.focus();
        return;
      }
    }
    closeSheet(false);
    action.run?.(values);
    if(!sheet.open)restoreDialogFocus();
  }
  buttons.forEach((a,i)=>{
    const b=document.createElement("button");
    b.type=i===0?"submit":"button";
    b.textContent=a.name;
    if(i===0)b.className="primary";
    else b.onclick=()=>invoke(a);
    footer.append(b);
  });
  byId("sheet-form").onsubmit=e=>{e.preventDefault();invoke(buttons[0]);};
  if(demo)sheet.showModal();
  else {
    appOverlay.hidden=false;
    phoneScreen.inert=true;
    sheet.show();
  }
  body.scrollTop=0;
  byId("sheet-title").focus({preventScroll:true});
}
function editNote(title,value,save) {
  dialog(title,[],[{key:"note",label:title,type:"textarea",value,maxLength:300}],
    [{name:"Save",run:v=>{save(v.note);render(false);}},{name:"Cancel"}]);
}

