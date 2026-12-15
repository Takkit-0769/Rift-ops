const $=id=>document.getElementById(id);
const icons={
 keyboard:'<rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 9h.1M9 9h.1M13 9h.1M17 9h.1M5 12h.1M9 12h.1M13 12h.1M17 12h.1M8 15h8"/>',
 full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 mouse:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M5 10h14M12 2v8"/><path fill="currentColor" d="M6 9Q6 3 12 3v6Z"/>',
 team:'<circle cx="10" cy="8" r="4"/><path d="M2 20v-1a8 6 0 0 1 16 0v1M17 5q5 3 0 6m2 3q4 1 3 6"/>',
 time:'<circle cx="12" cy="13" r="8.5"/><path d="M10 1.5h4M12 9v5l3 1M19 6l1.5-1.5"/>',
 cup:'<path d="M6 3h12v4q0 8-6 8t-6-8ZM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v5m-5 1h10"/>',
 next:'<path stroke-width="3.2" stroke-linecap="square" stroke-linejoin="miter" d="m3 5 7 7-7 7m10-14 7 7-7 7"/>',
 check:'<path stroke-width="3.2" d="m4 12 5 5L20 6"/>',
 on:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 5q6 7 0 14"/>',
 off:'<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>'
};
function icon(n){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[n]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const mapNames=['深水港湾','赤岩哨站','霓虹天台'],levels=['简单','普通','困难'];
let stage=0,level=1,mode='lobby',sound=true,ac;
function choose(group,idx){[...$(group).children].forEach((el,i)=>el.setAttribute('aria-pressed',i===idx))}
mapNames.forEach((n,i)=>{
 let b=document.createElement('button');b.className='map';b.style.setProperty('--y',[.5,50,99.5][i]+'%');
 b.innerHTML='<span>'+n+'</span>'+icon('check');b.onclick=()=>{stage=i;choose('maps',i);beep(500+90*i)};
 $('maps').append(b);
});
levels.forEach((n,i)=>{
 let b=document.createElement('button');b.className='option';
 b.innerHTML='<svg viewBox="0 0 22 21" fill="currentColor">'+[0,1,2].map(j=>'<rect x="'+(2+7*j)+'" y="'+(13-j*5)+'" width="4" height="'+(6+5*j)+'" opacity="'+(j>i?.22:1)+'"/>').join('')+'</svg>'+n;
 b.onclick=()=>{level=i;choose('levels',i);beep(370+i*110)};$('levels').append(b);
});
choose('levels',level);choose('maps',stage);
$('keys').innerHTML=[['移动','WASD'],['转动视角','鼠标'],['攻击 / 投掷','左键'],['切换开镜','右键'],['跳跃','Space'],['蹲下','Shift'],['趴下 / 起身','左 Ctrl'],['查看战绩','~（Tab 上方）'],['小刀','1'],['手枪','2'],['步枪 / 主枪','3'],['投掷物 / 切换种类','4'],['切换武器','Q'],['手动换弹','R'],['丢弃枪支','F'],['拾取 / 交换枪支','E'],['商店','Tab'],['暂停','Esc']].map(([t,k])=>'<div>'+t+'<kbd>'+k+'</kbd></div>').join('');
function audioReady(musicOnly=false){
 if((!sound&&!musicOnly)||!window.AudioContext)return;
 ac??=new AudioContext();
 if(ac.state==='suspended')ac.resume();
 return ac;
}
function beep(f=460,d=.075,vol=.04,type='sine',end=f*1.4){
 if(!audioReady())return;
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;
 o.type=type;o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(end,t+d);
 g.gain.value=vol;g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+d);
}
let noise;
function burst(vol,blade=false){
 if(!audioReady())return;
 if(!noise){noise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.24),ac.sampleRate);let arr=noise.getChannelData(0);for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1}
 const s=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter(),t=ac.currentTime;
 s.buffer=noise;f.type='lowpass';f.frequency.value=blade?1100:4200;f.frequency.exponentialRampToValueAtTime(180,t+.15);
 g.gain.value=vol;g.gain.exponentialRampToValueAtTime(.0001,t+.21);s.connect(f);f.connect(g);g.connect(ac.destination);s.start();
 if(!blade)beep(170,.16,vol*.64,'triangle',38);
}
function soundLabel(){
 $('sound').innerHTML=icon(sound?'on':'off');$('sound').setAttribute('aria-label',sound?'关闭音效':'开启音效');
 $('pauseSound').innerHTML=$('sound').innerHTML+(sound?'关闭音效':'开启音效');
}
$('sound').onclick=$('pauseSound').onclick=()=>{sound=!sound;soundLabel();beep()};soundLabel();
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').title='请按 F11 切换全屏'}};
$('help').onclick=()=>{$('helpPanel').hidden=false;$('helpPanel').scrollTop=0;$('got').focus({preventScroll:true});beep()};
$('got').onclick=()=>{$('helpPanel').hidden=true;$('help').focus()};
