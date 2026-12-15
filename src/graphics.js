// Render pacing is local. Network and simulation clocks use elapsed time.
let frameCap=0,renderScale=1,autoScale=true,displayStats=true;
let dueAt=0,sampleAt=0,rendered=0,slowSamples=0,fastSamples=0;
function resetFrames(){
 dueAt=sampleAt=rendered=slowSamples=fastSamples=0;
 $('metrics').hidden=!displayStats;
 $('metrics').textContent='— FPS'
}
function renderDue(now){
 if(frameCap){
 const interval=1000/frameCap;
 if(now<dueAt-.6)return false;
 dueAt=(!dueAt||now-dueAt>interval?now:dueAt)+interval
 }
 if(!sampleAt||now-sampleAt>2500){sampleAt=now;rendered=0}
 else rendered++;
 const ms=now-sampleAt;
 if(ms>=1000){
 const fps=Math.round(1000*rendered/ms);
 sampleAt=now;rendered=0;
 if(displayStats)$('metrics').textContent=fps+' FPS'+(net?'  ·  '+(latency??'—')+' ms':'');
 if(autoScale){
 const target=Math.min(frameCap||60,60);
 slowSamples=fps<target*.83?slowSamples+1:0;
 fastSamples=fps>=target*.97?fastSamples+1:0;
 if(slowSamples>=2||fastSamples>=10){
 const next=clamp(renderScale+(slowSamples>=2?-.15:.05),.55,1);
 if(Math.abs(next-renderScale)>.001){renderScale=next;resize()}
 slowSamples=fastSamples=0
 }
 }
 }
 return true
}
function readDisplay(){
 try{
 const prefs=JSON.parse(localStorage.getItem('rift.graphics'));
 if(prefs){
 if([...$('fpsLimit').options].some(o=>o.value===prefs.cap))frameCap=+prefs.cap;
 if([...$('resolution').options].some(o=>o.value===prefs.scale)){
 renderScale=+prefs.scale||1;autoScale=prefs.scale==='0'
 }
 displayStats=prefs.stats!==false
 }
 }catch{}
}
readDisplay();
let displayOrigin;
function openDisplay(){
 displayOrigin=this;
 $('fpsLimit').value=frameCap;
 $('resolution').value=autoScale?'0':String(renderScale).replace(/^0\./,'.');
 $('showStats').checked=displayStats;
 $('graphics').hidden=false;
 $('fpsLimit').focus()
}
function closeDisplay(){
 $('graphics').hidden=true;
 displayOrigin?.focus()
}
$('displayBtn').onclick=$('pauseDisplay').onclick=openDisplay;
$('graphicsDone').onclick=()=>{
 const cap=$('fpsLimit').value,scale=$('resolution').value,stats=$('showStats').checked;
 frameCap=+cap;autoScale=scale==='0';renderScale=+scale||1;displayStats=stats;
 try{localStorage.setItem('rift.graphics',JSON.stringify({cap,scale,stats}))}catch{}
 resetFrames();resize();closeDisplay()
};
window.addEventListener('keydown',e=>{
 if($('graphics').hidden)return;
 if(e.code==='Escape'){e.preventDefault();closeDisplay()}
 e.stopImmediatePropagation()
},true);
