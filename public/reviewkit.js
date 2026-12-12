/*DEVKIT:START*/
/* AMIT review kit v3.1 — jump · autofill · review codes, for any learning product.
   Entry: a small "?" button in the corner (default). In team mode the tools fold into a dark dot you can drag anywhere; tap it to open the bar, tap the small dot at its start to fold it again. Folded = no codes on screen. Clicking it opens the team bar and marks this
   session as TEAM: DEV.on() becomes true and the event "amit:team" fires, so the product can tag
   anything it saves as team, never as a student. Also opens with #dev / ?dev=1 (review works too).
   window.RV_ENTRY = "link" before the kit hides the "?" (link only).
   Comments: shared in the artifact database (collection "review") when the page declares the db
   capability; otherwise kept in this browser. Claude reads the shared list directly.
   The release copy for students is built without this block (delete from DEVKIT:START to DEVKIT:END).
   The product registers:
     DEV.scenes([{code:"9", title:"הדואר", go:()=>showScene("post"), prepare:()=>sampleJourneyUpTo("post")}, ...])
       go       opens the scene directly;  prepare  fills the state a real player would have on arrival (sample journey)
     DEV.fill("12Q1", ()=>{ ... set reasonable answers through the product's own state/actions ... }, "סקר: 3 תשובות")
       one per required task; must use the same code path as a player (state + done()), never skip the check itself
     DEV.state(()=>({station, step, answers}))     small snapshot shown in the panel and attached to review notes
     window.RV_BUILD = "b14";  window.RV_TITLE = "המסע הקטן";  window.RV_LINK = "<the claude.ai artifact link>";  window.RV_FIXED = {"13B5":"b14 · ..."};  window.RV_SINK = note => Promise   (optional)
   Mark elements for review: data-rv="9P4" · screen roots data-rv-screen="9" data-rv-title="הדואר" · AI text data-rv-src="ai".
   Test scripts: DEV.jump("9"), DEV.fillHere(), DEV.fillAll(), DEV.list(), DEV.getState(), RV.audit(), RV.notes(). */
(function(){
"use strict";
if(window.__amitDevKit)return;window.__amitDevKit=1;
var Q=location.search+"&"+location.hash.replace("#","&"), ON=/[?&](dev|review)(=1)?(?=&|$)/.test(Q)||(function(){try{return sessionStorage.getItem("amit.dev")==="1";}catch(e){return false;}})();
if(/[?&](dev|review)=0/.test(Q)){try{sessionStorage.removeItem("amit.dev");}catch(e){}ON=false;}
var SC=[],FL={},FLT={},ST=null,picking=false,host,panel,tab="review";
var KEY="amit.review."+location.pathname,NAME="amit.review.name",COL=null,booted=false,entry=null;
var TYPES=[["bug","באג"],["content","תוכן"],["design","עיצוב"],["asset","תמונה/סרטון/קול"],["sensitive","רגיש"],["idea","רעיון/הצעה"]];
var PRI=[["block","חוסם"],["must","חשוב"],["nice","כדאי"]];
var notes=load();
function load(){try{return JSON.parse(localStorage.getItem(KEY)||"[]");}catch(e){return [];}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(notes));}catch(e){}}
function getName(){try{return localStorage.getItem(NAME)||"";}catch(e){return "";}}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function visible(el){var r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight;}
function screenOf(el){var s=el&&el.closest?el.closest("[data-rv-screen]"):null;if(!s){var all=document.querySelectorAll("[data-rv-screen]");for(var i=0;i<all.length;i++)if(visible(all[i])){s=all[i];break;}}return s?{code:s.getAttribute("data-rv-screen"),title:s.getAttribute("data-rv-title")||""}:{code:"",title:document.title};}
function textOf(el){return (el.getAttribute("aria-label")||el.innerText||el.alt||"").replace(/\s+/g," ").trim().slice(0,120);}
function bnum(s){var m=String(s||"").match(/b(\d+)/);return m?+m[1]:0;}
function isFixed(x){var f=(window.RV_FIXED||{})[x.code];if(!f)return false;var fb=bnum(f),nb=bnum(x.build);return !fb||!nb||nb<fb;}
function openOn(c){return notes.filter(function(x){return x.code===c&&!isFixed(x);});}
function snap(){try{return ST?ST():null;}catch(e){return {error:String(e)};}}
/* ---------- public API (no-ops for students) ---------- */
var DEV={on:function(){return ON;},
 team:function(){if(ON)return;ON=true;try{sessionStorage.setItem("amit.dev","1");}catch(e){}if(entry)entry.remove();entry=null;try{document.dispatchEvent(new CustomEvent("amit:team"));}catch(e){}start();},
 scenes:function(list){SC=(list||[]).filter(function(s){return s&&s.code&&typeof s.go==="function";});if(ON)render();},
 fill:function(code,fn,label){if(typeof fn==="function"){FL[code]=fn;FLT[code]=label||"";}},
 state:function(fn){ST=fn;},
 list:function(){return SC.map(function(s){return {code:s.code,title:s.title||""};});},
 getState:snap,
 jump:function(code){if(!ON)return Promise.reject(new Error("team mode is off"));var s=SC.filter(function(x){return String(x.code)===String(code);})[0];if(!s)return Promise.reject(new Error("no scene "+code));
  return Promise.resolve(s.prepare?s.prepare():null).then(function(){return s.go();}).then(function(){if(ON){close();render();}return true;});},
 fillHere:function(){if(!ON)return [];var codes=Object.keys(FL).filter(function(c){var el=document.querySelector('[data-rv="'+c+'"]');return !el||visible(el);});
  var done=[];codes.forEach(function(c){var el=document.querySelector('[data-rv="'+c+'"]');if(el&&!visible(el))return;try{FL[c]();done.push(c);}catch(e){console.warn("fill "+c,e);}});if(ON)render();return done;},
 fillAll:function(){if(!ON)return [];var done=[];Object.keys(FL).forEach(function(c){try{FL[c]();done.push(c);}catch(e){console.warn("fill "+c,e);}});if(ON)render();return done;}};
window.DEV=DEV;
window.RV={notes:function(){return notes.slice();},
 audit:function(){var bad=[],seen={};document.querySelectorAll("[data-rv]").forEach(function(el){var c=el.getAttribute("data-rv");if(seen[c])bad.push("duplicate "+c);seen[c]=1;});
  document.querySelectorAll("button,a[href],input,select,textarea,img,video,audio,[role=button]").forEach(function(el){if(!el.closest("#amit-dev")&&!el.closest("[data-rv]"))bad.push("uncoded "+el.tagName.toLowerCase()+" "+textOf(el).slice(0,30));});
  if(!document.querySelector("[data-rv-screen]"))bad.push("no data-rv-screen roots");if(!SC.length)bad.push("no scenes registered for jump");return bad;}};
function addEntry(){if(ON||window.RV_ENTRY==="link"||entry)return;var st=document.createElement("style");st.textContent="#amit-dev-entry{position:fixed;bottom:calc(10px + env(safe-area-inset-bottom,0px));left:10px;z-index:2147483000;width:36px;height:36px;border-radius:50%;border:1.5px solid rgba(43,33,64,.35);background:rgba(255,255,255,.85);color:#2b2140;font:700 17px system-ui,sans-serif;cursor:pointer;opacity:.7}#amit-dev-entry:hover,#amit-dev-entry:focus-visible{opacity:1;outline:3px solid #5b2fb0;outline-offset:2px}";document.head.appendChild(st);
 entry=document.createElement("button");entry.type="button";entry.id="amit-dev-entry";entry.textContent="?";entry.setAttribute("aria-label","כלי צוות");entry.title="כלי צוות";entry.onclick=function(){DEV.team();};document.body.appendChild(entry);}
function start(){if(booted)return;booted=true;try{sessionStorage.setItem("amit.dev","1");}catch(e){}connect();if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();}
/* shared comments: artifact db when declared, else this browser */
function connect(){try{if(!window.claude||!window.claude.use)return;window.claude.use("db").then(function(db){if(!db)return;COL=db.collection("review");
  COL.orderBy("at").onSnapshot(function(s){notes=s.docs.map(function(d,i){var x=Object.assign({},d.data());x.id=d.id;x.n=i+1;return x;});if(panel&&panel.getAttribute("aria-label")==="ההערות")openList();else render();},function(){COL=null;});}).catch(function(){});}catch(e){}}
function store(note){if(COL){COL.doc(note.id).set(note).catch(function(){COL=null;notes.push(note);save();render();toast("לא נשמר ברשימה המשותפת. נשמר במכשיר הזה.");});}else{notes.push(note);save();}}
function remove(id){if(COL){COL.doc(id).delete().catch(function(){toast("אין הרשאה למחוק.");});}else{notes=notes.filter(function(x){return x.id!==id;});notes.forEach(function(x,i){x.n=i+1;});save();}}
/* ---------- team UI ---------- */
var css="#amit-dev{all:initial}#amit-dev *{box-sizing:border-box;font-family:Rubik,Heebo,'Arial Hebrew',system-ui,sans-serif}"+
".dv-bar{position:fixed;bottom:var(--dy,10px);left:var(--bx,10px);white-space:nowrap;max-width:calc(100vw - 8px);overflow-x:auto;z-index:2147483000;display:flex;gap:6px;direction:rtl;background:#2b2140;border-radius:999px;padding:6px;box-shadow:0 6px 18px rgba(0,0,0,.25);align-items:center}"+
".dv-dot{position:fixed;bottom:var(--dy,10px);left:var(--dx,10px);z-index:2147483000;width:44px;height:44px;border-radius:50%;border:3px solid #fff3b0;background:#2b2140;cursor:grab;touch-action:none;box-shadow:0 4px 14px rgba(0,0,0,.3);display:grid;place-items:center;padding:0}.dv-dot .rv-cnt{font:700 12px/18px monospace}.dv-bar .dv-dot.in{background:#2b2140;color:#fff3b0;font:700 15px/1 system-ui,sans-serif;min-height:0;padding:0}.dv-dot.in{position:static;width:30px;height:30px;border-width:2px;box-shadow:none;flex:none}.dv-dot:focus-visible{outline:3px solid #5b2fb0;outline-offset:2px}.dv-bar b{color:#fff3b0;font-size:12px;padding:0 6px}.dv-bar button{min-height:38px;border:0;border-radius:999px;padding:0 12px;background:#fff;color:#2b2140;font-weight:700;font-size:14px;cursor:pointer}.dv-bar button[aria-pressed=true]{background:#fff3b0}"+
".rv-badge{position:absolute;z-index:2147482999;pointer-events:none;background:#2b2140;color:#fff;font:700 11px/16px monospace;padding:0 4px;border-radius:4px;direction:ltr;white-space:nowrap}.rv-badge.fixed{background:#17603f}.rv-badge.ai{background:#8a560f}.rv-badge.fill{background:#5b2fb0}.rv-badge.has{pointer-events:auto;cursor:pointer}.rv-cnt{font-style:normal;background:#e8772e;color:#1f1300;border-radius:999px;padding:0 6px;margin-inline-start:2px}.rv-open{outline:2px solid #e8772e!important;outline-offset:2px!important}.dv-legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:#6b6378}.dv-legend b{font-family:monospace}.rv-badge.grp{background:#fff;color:#2b2140;border:1.5px solid #2b2140}"+
".rv-outline{outline:2px dashed #7b4bd1!important;outline-offset:2px!important}.rv-ai{outline:2px dashed #b8741a!important}"+
".dv-panel{position:fixed;bottom:calc(var(--dy,10px) + 54px);left:max(10px,min(var(--bx,10px),calc(100vw - 450px)));z-index:2147483001;width:min(440px,calc(100vw - 20px));max-height:calc(100vh - var(--dy,10px) - 70px);overflow:auto;direction:rtl;background:#fff;color:#2b2140;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.3);padding:16px;display:flex;flex-direction:column;gap:10px;font-size:15px}"+
".dv-panel h2{margin:0;font-size:18px}.dv-panel label{font-weight:700;font-size:13px}.dv-panel input,.dv-panel textarea{width:100%;min-height:40px;border:1.5px solid #7d7389;border-radius:8px;padding:8px;font-size:15px;color:#2b2140;background:#fffdf8}"+
".dv-chips{display:flex;flex-wrap:wrap;gap:6px}.dv-chips button{min-height:36px;border:1.5px solid #7d7389;border-radius:999px;background:#fff;padding:0 12px;font-size:14px;cursor:pointer;color:#2b2140}.dv-chips button[aria-pressed=true]{border:2px solid #5b2fb0;background:#f3eefc;font-weight:700}"+
".dv-row{display:flex;gap:8px;flex-wrap:wrap}.dv-go{min-height:42px;border:0;border-radius:999px;background:#5b2fb0;color:#fff;font-weight:700;padding:0 16px;cursor:pointer}.dv-sec{min-height:42px;border:1.5px solid #5b2fb0;border-radius:999px;background:#fff;color:#5b2fb0;font-weight:700;padding:0 14px;cursor:pointer}"+
".dv-item{border-top:1px solid #e6dccb;padding-top:8px;font-size:14px}.dv-item b,.dv-code{font-family:monospace;direction:ltr;unicode-bidi:isolate}.dv-muted{color:#6b6378;font-size:13px}"+
".dv-scenes{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px}.dv-scenes button{min-height:44px;border:1.5px solid #7d7389;border-radius:10px;background:#fff;text-align:right;padding:6px 8px;cursor:pointer;color:#2b2140;font-size:13px}.dv-scenes button b{display:block;font-family:monospace}"+
".dv-pre{background:#f6f1e7;border-radius:8px;padding:8px;font:12px/1.4 monospace;direction:ltr;text-align:left;white-space:pre-wrap;max-height:200px;overflow:auto}";
function boot(){host=document.createElement("div");host.id="amit-dev";var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);document.body.appendChild(host);render();
 document.addEventListener("keydown",function(e){if(e.key!=="Escape")return;if(panel||picking){picking=false;close();render();}else if(OPEN)setOpen(false);},true);
 document.addEventListener("click",function(e){var bd=e.target.closest&&e.target.closest(".rv-badge.has");if(bd){e.preventDefault();e.stopPropagation();picking=false;openThread(bd.getAttribute("data-c"));return;}if(!picking||host.contains(e.target))return;var el=e.target.closest("[data-rv]")||e.target.closest("[data-rv-screen]");e.preventDefault();e.stopPropagation();picking=false;openForm(el);},true);
 window.addEventListener("resize",function(){place();badges();});window.addEventListener("scroll",badges,true);setInterval(badges,1500);}
var OPEN=(function(){try{return sessionStorage.getItem("amit.dev.open")!=="0";}catch(e){return true;}})(),POS=(function(){try{return JSON.parse(localStorage.getItem("amit.dev.pos"))||{x:10,y:10};}catch(e){return {x:10,y:10};}})(),moved=false;
function place(){var w=innerWidth,h=innerHeight;POS.x=Math.max(4,Math.min(POS.x,w-48));POS.y=Math.max(4,Math.min(POS.y,h-48));host.style.setProperty("--dx",POS.x+"px");host.style.setProperty("--dy",POS.y+"px");var bar=host.querySelector(".dv-bar"),bx=POS.x;if(bar){bx=Math.max(4,Math.min(POS.x,w-bar.offsetWidth-4));}host.style.setProperty("--bx",bx+"px");}
function setOpen(v){OPEN=v;try{sessionStorage.setItem("amit.dev.open",v?"1":"0");}catch(e){}if(!v){picking=false;close();}render();}
function drag(h){h.addEventListener("pointerdown",function(e){var sx=e.clientX,sy=e.clientY,ox=POS.x,oy=POS.y;moved=false;h.setPointerCapture(e.pointerId);
  function mv(ev){var dx=ev.clientX-sx,dy=ev.clientY-sy;if(Math.abs(dx)+Math.abs(dy)>5)moved=true;if(moved){POS.x=ox+dx;POS.y=oy-dy;place();}}
  function up(){h.removeEventListener("pointermove",mv);h.removeEventListener("pointerup",up);if(moved){try{localStorage.setItem("amit.dev.pos",JSON.stringify(POS));}catch(e){}}}
  h.addEventListener("pointermove",mv);h.addEventListener("pointerup",up);});}
function render(){if(!host)return;place();var open=notes.filter(function(x){return !isFixed(x);}).length;
 if(!OPEN){host.innerHTML='<button type="button" class="dv-dot" data-a="open" aria-label="פתיחת כלי הצוות" title="כלי צוות (גוררים כדי להזיז)">'+(open?'<i class="rv-cnt">'+open+'</i>':'')+'</button>';
  var d=host.querySelector(".dv-dot");drag(d);d.onclick=function(){if(moved){moved=false;return;}setOpen(true);};badges();return;}
 host.innerHTML='<div class="dv-bar" role="toolbar" aria-label="כלי צוות"><button type="button" class="dv-dot in" data-a="min" aria-label="קיפול כלי הצוות לנקודה" title="קיפול לנקודה (גוררים כדי להזיז)">✕</button><b>צוות'+(window.RV_BUILD?' · '+esc(window.RV_BUILD):'')+'</b>'+
 '<button type="button" data-a="jump" aria-pressed="'+(panel&&tab==="jump")+'">קפיצה</button>'+
 '<button type="button" data-a="fill">מילוי אוטומטי</button>'+
 '<button type="button" data-a="pick" aria-pressed="'+picking+'">'+(picking?'הקישו על רכיב…':'+ הערה')+'</button>'+
 '<button type="button" data-a="list">הערות ('+notes.length+')</button></div>';
 drag(host.querySelector(".dv-dot.in"));
 host.querySelector(".dv-bar").onclick=function(e){var a=e.target.closest("button");if(!a)return;a=a.getAttribute("data-a");
  if(a==="min"){if(moved){moved=false;return;}setOpen(false);}
  else if(a==="jump"){tab="jump";openJump();}else if(a==="fill"){var d=DEV.fillHere();toast(d.length?"מולא: "+d.join(", "):"אין במסך הזה משימה עם מילוי אוטומטי");}
  else if(a==="pick"){picking=!picking;close();render();}else if(a==="list")openList();};
 if(panel)host.appendChild(panel);place();badges();}
function toast(t){var d=document.createElement("div");d.className="dv-panel";d.setAttribute("role","status");d.textContent=t;host.appendChild(d);setTimeout(function(){d.remove();},2600);}
function badges(){document.querySelectorAll(".rv-badge").forEach(function(b){b.remove();});document.querySelectorAll(".rv-outline,.rv-ai,.rv-open").forEach(function(x){x.classList.remove("rv-outline","rv-ai","rv-open");});if(!OPEN)return;
 var fixed=window.RV_FIXED||{};document.querySelectorAll("[data-rv]").forEach(function(el){if(!visible(el))return;var r=el.getBoundingClientRect(),c=el.getAttribute("data-rv"),ai=el.getAttribute("data-rv-src")==="ai",b=document.createElement("span");
  b.className="rv-badge"+(fixed[c]?" fixed":"")+(ai?" ai":"")+(FL[c]?" fill":"");var on=openOn(c).length;b.setAttribute("data-c",c);b.innerHTML=esc(c)+(fixed[c]?" ✓":"")+(ai?" AI":"")+(FL[c]?" ⚡":"")+(on?' <i class="rv-cnt">'+on+"</i>":"");if(on){b.className+=" has";b.title=on+" הערות פתוחות";}var grp=!!el.querySelector("[data-rv]");if(grp){b.className+=" grp";b.style.top=(r.top+scrollY-18)+"px";b.style.left=(r.left+scrollX)+"px";}else{b.style.top=(r.top+scrollY-8)+"px";b.style.left=(r.right+scrollX-4)+"px";b.style.transform="translateX(-100%)";}document.body.appendChild(b);el.classList.add(on?"rv-open":(ai?"rv-ai":"rv-outline"));});}
var LEGEND='<div class="dv-legend"><span><b>2Q1</b> קוד הרכיב</span><span>⚡ יש מילוי אוטומטי</span><span>✓ תוקן</span><span><i class="rv-cnt">2</i> הערות פתוחות (הקישו לקריאה)</span><span>AI טקסט שכתב AI</span></div>';
function noteHtml(x){var t={},p={};TYPES.forEach(function(a){t[a[0]]=a[1];});PRI.forEach(function(a){p[a[0]]=a[1];});return '<div class="dv-item"><b>'+esc(x.code)+'</b> · '+esc(t[x.type]||x.type)+' · '+esc(p[x.priority]||x.priority)+(isFixed(x)?' · <span style="color:#17603f">✓ תוקן</span>':'')+'<br>'+(x.now?esc(x.now):'')+(x.want?' → '+esc(x.want):'')+'<br><span class="dv-muted">'+esc(x.reviewer)+(x.build?' · '+esc(x.build):'')+'</span></div>';}
function openThread(c){var p=mk("הערות על "+c),list=notes.filter(function(x){return x.code===c;});
 p.innerHTML='<h2>הערות על <span class="dv-code">'+esc(c)+'</span></h2>'+LEGEND+(list.length?list.map(noteHtml).join(""):'<p class="dv-muted">אין עדיין הערות.</p>')+'<div class="dv-row"><button type="button" class="dv-go" data-a="add">+ הערה על '+esc(c)+'</button><button type="button" class="dv-sec" data-a="x">סגירה</button></div>';
 p.onclick=function(e){var a=e.target.getAttribute("data-a");if(a==="x"){close();render();}if(a==="add")openForm(document.querySelector('[data-rv="'+c+'"]'));};}
function close(){if(panel){panel.remove();panel=null;}}
function mk(label){close();panel=document.createElement("div");panel.className="dv-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label",label);host.appendChild(panel);return panel;}
function openJump(){var p=mk("קפיצה");var cur=screenOf(null).code;
 p.innerHTML='<h2>קפיצה למסך</h2>'+(SC.length?'<div class="dv-scenes">'+SC.map(function(s){return '<button type="button" data-j="'+esc(s.code)+'"'+(String(s.code)===String(cur)?' aria-current="true" style="border:2px solid #5b2fb0"':'')+'><b>'+esc(s.code)+'</b>'+esc(s.title||"")+'</button>';}).join("")+'</div><p class="dv-muted" style="margin:0">הקפיצה ממלאת מסע לדוגמה עד המסך, כמו ששחקן היה מגיע אליו.</p>':'<p>המוצר עוד לא רשם מסכים (DEV.scenes).</p>')+'<div class="dv-row"><button type="button" class="dv-sec" data-a="x">סגירה</button></div>';
 p.onclick=function(e){var j=e.target.closest("[data-j]");if(j){DEV.jump(j.getAttribute("data-j")).catch(function(err){toast("הקפיצה נכשלה: "+err.message);});return;}if(e.target.getAttribute("data-a")==="x"){close();render();}};}
function chips(list,cur,name){return '<div class="dv-chips" role="group" aria-label="'+name+'">'+list.map(function(x){return '<button type="button" data-v="'+x[0]+'" aria-pressed="'+(cur===x[0])+'">'+x[1]+'</button>';}).join("")+'</div>';}
/* element → its groups → the screen → general */
function chain(el,scr){var out=[],seen={},add=function(c,l){if(c&&!seen[c]){seen[c]=1;out.push({code:c,label:l});}};
 var e=el&&el.closest?el.closest("[data-rv]"):null,first=true;while(e){add(e.getAttribute("data-rv"),first?"הרכיב":"הקבוצה");first=false;e=e.parentElement?e.parentElement.closest("[data-rv]"):null;}
 if(scr&&scr.code)add(scr.code,"המסך כולו");add("G","כללי");return out;}
function openForm(el){var scr=screenOf(el),code=el?(el.getAttribute("data-rv")||el.getAttribute("data-rv-screen")||"G"):(scr.code||"G"),fixed=(window.RV_FIXED||{})[code],ai=!!(el&&el.getAttribute("data-rv-src")==="ai");
 var n={type:ai?"content":"",pri:"must"},p=mk("הערה חדשה");
 p.innerHTML='<h2>הערה על <span class="dv-code">'+esc(code)+'</span></h2><span class="dv-muted">'+esc((scr.code?"מסך "+scr.code+" · ":"")+scr.title)+(el&&el.hasAttribute("data-rv")?' · "'+esc(textOf(el))+'"':'')+'</span>'+(fixed?'<span class="dv-muted" style="color:#17603f">✓ תוקן: '+esc(fixed)+'</span>':'')+
 '<label>על מה ההערה?</label><div class="dv-chips" data-chain role="group" aria-label="על מה ההערה">'+chain(el,scr).map(function(c){return '<button type="button" data-c="'+esc(c.code)+'" aria-pressed="'+(c.code===code)+'"><b class="dv-code">'+esc(c.code)+'</b> '+esc(c.label)+'</button>';}).join("")+'</div>'+'<div data-f="prev"></div><label for="dv-code">קוד</label><input id="dv-code" data-f="code" value="'+esc(code)+'" dir="ltr">'+
 '<label>סוג</label>'+chips(TYPES,n.type,"סוג")+'<label>עדיפות</label>'+chips(PRI,n.pri,"עדיפות")+
 '<label for="dv-now">מה קורה עכשיו?</label><textarea id="dv-now" data-f="now" rows="2"></textarea>'+
 '<label for="dv-want">מה צריך להיות? (בתוכן: הנוסח המדויק או מספר השורה במסמך התוכן)</label><textarea id="dv-want" data-f="want" rows="3"></textarea>'+
 '<label for="dv-who">השם שלכם</label><input id="dv-who" data-f="who" value="'+esc(getName())+'">'+
 '<p class="dv-muted" data-f="err" style="margin:0" role="alert"></p><div class="dv-row"><button type="button" class="dv-go" data-a="save">שמירת ההערה</button><button type="button" class="dv-sec" data-a="x">ביטול</button></div>';
 p.querySelector("[data-chain]").onclick=function(e){var c=e.target.closest("[data-c]");if(!c)return;p.querySelector("#dv-code").value=c.getAttribute("data-c");p.querySelector("h2 .dv-code").textContent=c.getAttribute("data-c");showPrev(c.getAttribute("data-c"));p.querySelectorAll("[data-chain] button").forEach(function(b){b.setAttribute("aria-pressed",String(b===c));});};
 var g=p.querySelectorAll(".dv-chips:not([data-chain])");[0,1].forEach(function(i){g[i].onclick=function(e){var v=e.target.getAttribute("data-v");if(!v)return;if(i===0)n.type=v;else n.pri=v;g[i].querySelectorAll("button").forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-v")===v));});};});
 function showPrev(c){var l=notes.filter(function(x){return x.code===c;}),box=p.querySelector('[data-f=prev]');box.innerHTML=l.length?'<p class="dv-muted" style="margin:0;color:#9a3b12;font-weight:700">כבר נכתבו '+l.length+' הערות על '+esc(c)+'. בדקו שזו לא אותה הערה:</p>'+l.map(noteHtml).join(""):"";}
 showPrev(code);
 p.querySelector("#dv-now").focus();
 p.querySelector('[data-a=x]').onclick=function(){close();render();};
 p.querySelector('[data-a=save]').onclick=function(){var f=function(k){return p.querySelector('[data-f='+k+']').value.trim();},err=p.querySelector('[data-f=err]');
  if(!n.type){err.textContent="בחרו סוג הערה.";return;}if(!f("now")&&!f("want")){err.textContent="כתבו מה קורה או מה צריך להיות.";return;}if(!f("who")){err.textContent="כתבו את השם שלכם, כדי שנוכל לחזור אליכם.";return;}
  try{localStorage.setItem(NAME,f("who"));}catch(e){}
  var note={n:notes.length+1,id:"r"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),code:(f("code")||code).toUpperCase(),screen:scr.code,screenTitle:scr.title,element:el&&el.hasAttribute("data-rv")?textOf(el):"",aiText:ai,type:n.type,priority:n.pri,now:f("now"),want:f("want"),reviewer:f("who"),build:window.RV_BUILD||"",at:new Date().toISOString(),viewport:innerWidth+"x"+innerHeight,ua:navigator.userAgent.slice(0,120),state:snap()};
  store(note);if(window.RV_SINK){try{Promise.resolve(window.RV_SINK(note)).catch(function(){});}catch(e){}}close();render();toast("ההערה נשמרה ("+note.code+")");};}
function line(x){var t={},p={};TYPES.forEach(function(a){t[a[0]]=a[1];});PRI.forEach(function(a){p[a[0]]=a[1];});return x.n+" · "+x.code+" · "+(t[x.type]||x.type)+" · "+(p[x.priority]||x.priority)+" · "+(x.now||"")+(x.want?" → "+x.want:"")+" ("+x.reviewer+(x.build?", "+x.build:"")+")";}
function openList(){var p=mk("ההערות");
 p.innerHTML='<h2>ההערות ('+notes.length+')</h2>'+LEGEND+'<p class="dv-muted" style="margin:0">'+(COL?'רשימה משותפת: כל הצוות רואה, והבונה מקבל אותן ישירות.':'נשמרות במכשיר הזה. שלחו לבונה בהעתקה.')+'</p><div class="dv-row"><button type="button" class="dv-go" data-a="copy">העתקת בקשת תיקונים</button><button type="button" class="dv-sec" data-a="x">סגירה</button></div>'+
 notes.slice().reverse().map(function(x){return '<div class="dv-item"><b>'+esc(x.code)+'</b> · '+esc(line(x).split(" · ").slice(2).join(" · "))+' <button type="button" class="dv-sec" style="min-height:32px;padding:0 10px" data-del="'+esc(x.id)+'">מחיקה</button></div>';}).join("");
 p.onclick=function(e){var a=e.target.getAttribute("data-a"),d=e.target.getAttribute("data-del");
  if(d){remove(d);if(!COL){openList();render();}return;}
  var b=(window.RV_BUILD||"build");if(a==="x"){close();render();}else if(a==="copy")copy(brief(),e.target);};}
function brief(){var t={},p={};TYPES.forEach(function(a){t[a[0]]=a[1];});PRI.forEach(function(a){p[a[0]]=a[1];});
 var open=notes.filter(function(x){return !isFixed(x);});
 var name=window.RV_TITLE||document.title,link=window.RV_LINK||location.href.split("#")[0].split("?")[0];
 if(!open.length)return "אין הערות פתוחות · "+name+(window.RV_BUILD?" · גרסה "+window.RV_BUILD:"")+"\nקישור: "+link+"\n(No open review notes.)";
 var head=["בקשת תיקונים · "+name+(window.RV_BUILD?" · גרסה "+window.RV_BUILD:""),"קישור: "+link,
  "אלה ההערות שקיבלתי מהצוות ("+open.length+"). תקנו כל אחת לפי הקוד שלה, אל תשנו שום דבר אחר, ובסוף כתבו מה שיניתם בכל קוד.",
  "(Fix requests from the review team. Fix each item by its element code only, change nothing else, then list what changed per code.)",""];
 return head.concat(open.map(function(x,i){return (i+1)+". "+x.code+" · מסך "+(x.screen||"?")+(x.screenTitle?" "+x.screenTitle:"")+(x.element?' · "'+x.element+'"':"")+" · "+(t[x.type]||x.type)+" · "+(p[x.priority]||x.priority)+
  (x.now?"\n   עכשיו: "+x.now:"")+(x.want?"\n   צריך: "+x.want:"")+"\n   ("+x.reviewer+(x.build?", "+x.build:"")+")";})).join("\n");}
function csv(){var cols=["n","code","screen","screenTitle","element","type","priority","now","want","reviewer","build","at","viewport","aiText"];var q=function(v){v=v==null?"":String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};return [cols.join(",")].concat(notes.map(function(x){return cols.map(function(c){return q(x[c]);}).join(",");})).join("\n");}
function copy(t,btn){var ok=function(){if(btn)btn.textContent="הועתק ✓";};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,fb);else fb();function fb(){var ta=document.createElement("textarea");ta.value=t;host.appendChild(ta);ta.select();try{document.execCommand("copy");ok();}catch(e){}ta.remove();}}
if(ON)start();else if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",addEntry);else addEntry();
})();
/*DEVKIT:END*/
