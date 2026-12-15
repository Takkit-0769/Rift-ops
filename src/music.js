// Original four-part score. Each bar has sixteen steps, offsets are in semitones.
const scores=[
 {title:'待命序列',bpm:84,key:38,roots:[0,-4,-2,-5,0,-4,3,-2],
  chords:[[0,3,7,14],[0,4,7,11],[0,4,7,14],[0,3,7,10]],
  bass:[0,10],kick:[0,10],snare:[8],hat:[2,6,10,14],
  phrase:[[0,7],[6,14],[10,15],[14,14],[20,10],[26,7],[30,5]]},
 {title:'潮汐引擎',bpm:116,key:35,roots:[0,0,3,-2,0,5,3,-2],
  chords:[[0,3,7],[0,3,7],[0,4,7],[0,4,7]],
  bass:[0,3,6,8,10,14],kick:[0,6,10],snare:[4,12],hat:[2,4,6,9,10,14,15],
  phrase:[[0,0],[3,7],[6,12],[9,10],[12,7],[16,3],[22,7],[24,5],[30,2]]},
 {title:'赤沙行迹',bpm:99,key:38,roots:[0,1,0,-2,0,5,1,0],
  chords:[[0,4,7],[0,4,7],[0,4,7],[0,1,7]],
  bass:[0,6,10],kick:[0,7,10],snare:[6,12],hat:[2,5,8,11,14],
  phrase:[[0,12],[3,13],[4,12],[6,10],[9,7],[12,8],[14,7],[17,5],[20,4],[22,5],[26,1],[30,0]]},
 {title:'霓虹脉冲',bpm:132,key:33,roots:[0,-4,3,-2,0,-4,5,-2],
  chords:[[0,3,7,10],[0,4,7,11],[0,4,7,14],[0,4,7,10]],
  bass:[2,6,10,14],kick:[0,4,8,12],snare:[4,12],hat:[2,6,10,13,14,15],
  phrase:[[0,12],[3,15],[6,19],[10,22],[14,19],[16,17],[20,15],[23,10],[26,12],[30,7]]}
];
let musicEnabled=true,musicStarted=false,track=null,musicNoise;
function musicLabel(){
 const active=musicEnabled&&+$('volume').value>0;
 const note='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M9 5v11.2A4 3 0 1 0 11 19V9l9-2v7.2A4 3 0 1 0 22 17V2Z"/>'+(active?'':'<path stroke="#0c121e" stroke-width="5" d="M2 2l20 20"/><path stroke="currentColor" stroke-width="2" d="M2 2l20 20"/>')+'</svg>';
 const text=active?'关闭音乐':'开启音乐';
 $('music').innerHTML=note;$('music').title=text+' · '+scores[0].title;
 $('music').setAttribute('aria-label',text);$('music').setAttribute('aria-pressed',String(active));
 $('pauseMusic').innerHTML=note+text
}
function toggleMusic(){
 musicEnabled=!musicEnabled;
 if(musicEnabled&&!+$('volume').value)$('volume').value=45;
 musicLabel();syncMusic()
}
$('music').onclick=$('pauseMusic').onclick=toggleMusic;
$('volume').oninput=()=>{musicEnabled=+$('volume').value>0;musicLabel();syncMusic()};
musicLabel();
function unlockMusic(){
 if(musicStarted||!window.AudioContext)return;
 musicStarted=true;syncMusic()
}
window.addEventListener('pointerdown',unlockMusic,{capture:true,once:true});
window.addEventListener('keydown',unlockMusic,{capture:true,once:true});
document.addEventListener('visibilitychange',syncMusic);
function syncMusic(){
 if(!musicStarted)return;
 const idx=mode==='lobby'||mode==='error'?0:stage+1;
 const active=musicEnabled&&!document.hidden;
 if(track&&(!active||track.index!==idx)){
 const old=track;
 clearInterval(old.timer);old.out.gain.setTargetAtTime(0,ac.currentTime,.092);
 setTimeout(()=>{old.out.disconnect();old.echo.disconnect();old.feedback.disconnect()},720);
 track=null
 }
 if(!active||!audioReady(true))return;
 if(!track)track=makeTrack(idx);
 const scale=mode==='play'?.72:mode==='lobby'?1:.46;
 track.out.gain.setTargetAtTime(+$('volume').value*.01*scale,ac.currentTime,.12)
}
function makeTrack(index){
 const score=scores[index],step=15/score.bpm;
 const out=ac.createGain(),echo=ac.createDelay(1),feedback=ac.createGain(),wet=ac.createGain();
 out.gain.value=0;out.connect(ac.destination);
 echo.delayTime.value=3*step;feedback.gain.value=.31;wet.gain.value=.29;
 echo.connect(feedback).connect(echo);echo.connect(wet).connect(out);
 if(!musicNoise){
 musicNoise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.3),ac.sampleRate);
 const data=musicNoise.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 }
 let cursor=0,next=ac.currentTime+.035;
 const hz=midi=>440*2**((midi-69)/12);
 function voice(t,f,duration,level,type,attack=.009,pan=0,send=false,end=0){
 const o=ac.createOscillator(),gain=ac.createGain(),stereo=ac.createStereoPanner();
 o.type=type;o.frequency.setValueAtTime(f,t);
 if(end)o.frequency.exponentialRampToValueAtTime(end,t+duration*.69);
 stereo.pan.value=pan;
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(level,t+attack);
 gain.gain.exponentialRampToValueAtTime(.00005,t+duration);
 o.connect(gain).connect(stereo).connect(out);if(send)stereo.connect(echo);
 o.start(t);o.stop(t+duration+.008)
 }
 function drum(t,hat){
 const src=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain();
 src.buffer=musicNoise;filter.type=hat?'highpass':'bandpass';
 filter.frequency.value=hat?7200:index===2?900:1700;
 g.gain.setValueAtTime(hat?.037:.093,t);g.gain.exponentialRampToValueAtTime(.0001,t+(hat?.076:.21));
 src.connect(filter).connect(g).connect(out);src.start(t);src.stop(t+.24)
 }
 function play(n,t){
 const bar=Math.floor(n/16),s=n%16,root=score.key+score.roots[bar%8],chord=score.chords[bar%4];
 const breakdown=bar%16===7||bar%16===15&&s>7;
 if(!s){
 chord.forEach((v,i)=>{
 const f=hz(root+12+v);
 voice(t,f,step*26,.034,'triangle',step*2,i%2?.56:-.56);
 voice(t,f*1.004,step*24,.021,'sine',step*3,i%2?-.46:.46)
 })
 }
 if(!breakdown&&score.kick.includes(s))voice(t,145,.29,.27,'sine',.004,0,false,42);
 if(!breakdown&&score.snare.includes(s)){
 drum(t,false);voice(t,index===2?230:176,.19,.095,'sine',.002,0,false,86)
 }
 if(!breakdown&&score.hat.includes(s))drum(t,true);
 if(score.bass.includes(s)){
 const note=root+(s===14&&bar%2?12:0);
 voice(t,hz(note),step*(index===0?11:4),.175,'triangle');
 voice(t,hz(note),step*5,.072,'sine')
 }
 if(index===1&&(s===3||s===11)){
 voice(t,528,.132,.034,'sine',.003,s===3?-.6:.6,true);
 voice(t,793,.096,.02,'sine',.002)
 }
 if(index===2&&s%3===0)voice(t,s%2?267:187,.19,.065,'sine',.002,-.24,false,96);
 if(index===3&&s%2===0){
 const v=chord[(s/2+bar)%4];
 voice(t,hz(root+24+v),step*2.55,.053,'triangle',.012,s%4?-.47:.47,true)
 }
 const note=score.phrase.find(([slot])=>slot===n%32);
 if(note&&(bar%8!==5||s<5)){
 const f=hz(score.key+24+note[1]+(bar%16>=8&&s>7?12:0));
 voice(t,f,step*(index===0?9:5),.066,index===0?'sine':'triangle',index===0?.09:.012,-.16,true);
 voice(t,f*(index===2?2.006:1.005),step*3,.028,'sine',.006,.26,true)
 }
 }
 function schedule(){
 if(next<ac.currentTime)next=ac.currentTime+.01;
 while(next<ac.currentTime+.26){play(cursor,next);cursor=(cursor+1)%256;next+=step}
 }
 schedule();
 return {out,echo,feedback,index,timer:setInterval(schedule,65)}
}
