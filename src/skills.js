// Gameplay applies the effect first. Only confirmed events reach this visual layer.
const skillInfo={
 arc:{name:'连锁电击',condition:'命中后自动连锁至 7 米内另一目标',passive:true},
 heal:{name:'生命虹吸',condition:'命中时恢复生命，满血时不再增加',passive:true},
 spread:{name:'七束散射',condition:'每次开火自动发出七束能量',passive:true},
 comet:{name:'彗尾拖影'},
 flux:{name:'流光脉冲'},
 prism:{name:'棱镜折光'},
 polar:{name:'极地光环'},
 aurora:{name:'极光星芒'}
};
function skillDetails(w,id){
 let active='无',passive='无',detail=w.trait,label='触发条件';
 const info=skillInfo[w.effect];
 if(id>=ARMOR){passive='护甲吸收';detail='受到伤害时先消耗护甲。新护甲替换当前护甲，阵亡后清空。'}
 else if(id>=BOMB){active='投掷';detail='按 4 选中，左键投出，碰撞时生效。'+w.trait}
 else if(info?.passive){
 passive=info.name;
 if(w.effect==='arc')detail='命中后，在首个目标周围 '+w.arcRange+' 米内，自动连锁到最近的无遮挡、无保护对手，造成 '+w.arcDamage+' 点伤害。';
 if(w.effect==='heal')detail='命中未受保护的对手时恢复 '+w.healAmount+' 点生命，上限 100。满血时不增加。';
 if(w.effect==='spread')detail='开火自动发出 '+w.beams+' 束能量。每束命中造成 '+w.damage+' 点伤害，可叠加。'
 }else{
 label=info?'开火特效':'装备特点';
 if(info)detail=info.name+'（仅视觉）。'+w.trait
 }
 return '<div class="skillInfo"><div><span>主动技能 <b>'+active+'</b></span><span>被动技能 <b>'+passive+'</b></span></div><p><strong>'+label+'</strong> '+detail+'</p></div>'
}
const skillCanvas=$('skillLayer'),ink=skillCanvas.getContext('2d');
const bursts=[];
let lastStyle='',lastStyleTime=-1;
function clearSkillFx(){
 bursts.length=0;lastStyle='';lastStyleTime=-1;
 skillCanvas.hidden=true;endRecovery()
}
function queueSkill(effect,life,data){
 if(bursts.length>=14)bursts.shift();
 bursts.push({effect,life,age:0,...data})
}
function showAbility(effect,owner,from,to,value){
 const local=owner===player;
 if(effect==='heal'){
 if(!value||!to.hp)return;
 if(local)beginRecovery(value);
 else if(visible(player,to))queueSkill('heal',.58,{unit:to});
 return
 }
 if(effect!=='arc'||(!local&&(!visible(player,from)||!visible(player,to))))return;
 // A repeat between the same two targets replaces the fading discharge.
 const previous=bursts.findIndex(f=>f.effect==='arc'&&f.from===from&&f.to===to);
 if(previous>=0)bursts.splice(previous,1);
 queueSkill('arc',.68,{from,to,a:toVec(from),b:toVec(to),bolt:createBolt()});
 if(local)beep(950,.12,.035,'triangle',160)
}
function showShotEffect(w,end){
 const effect=w.effect,info=skillInfo[effect];
 if(!info||info.passive)return;
 const fresh=effect!==lastStyle||elapsed-lastStyleTime>.55;
 if(fresh||!bursts.some(f=>f.effect===effect&&f.age<.115))queueSkill(effect,.32,{end});
 lastStyle=effect;lastStyleTime=elapsed
}
function projectFx(v){
 const p=v.clone().project(cam);
 if(p.z>1||p.z< -1||Math.abs(p.x)>3||Math.abs(p.y)>3)return null;
 return {x:(1+p.x)*innerWidth*.5,y:(1-p.y)*innerHeight*.5}
}
function strokeFx(points,width,color){
 ink.beginPath();
 for(const p of points)ink.lineTo(p.x,p.y);
 ink.strokeStyle=color;ink.lineWidth=width;ink.stroke()
}
function ringFx(p,r,width,color,sides=0,angle=0){
 if(sides){
 const chain=[];
 for(let i=0;i<=sides;i++){
 const a=angle+i*Math.PI*2/sides;
 chain.push({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r})
 }
 strokeFx(chain,width,color)
 }else{
 ink.beginPath();ink.arc(p.x,p.y,r,0,2*Math.PI);
 ink.lineWidth=width;ink.strokeStyle=color;ink.stroke()
 }
}
function flareFx(p,n,r,color,angle){
 for(let i=0;i<n;i++){
 const a=angle+i*2*Math.PI/n,d=r*(i%2?.72:1);
 strokeFx([.57,1].map(k=>({x:p.x+Math.cos(a)*d*k,y:p.y+Math.sin(a)*d*k})),2.6,color)
 }
}
function shotFx(f,u,s){
 const color=effectColors[f.effect],r=(15+35*u)*s;
 const center={x:innerWidth/2,y:innerHeight/2};
 const p=projectFx(f.end)||center;
 if(f.effect==='prism'){
 for(let i=0;i<3;i++)ringFx(p,r*(1+i*.33),2*s,['#7cefff',color,'#fff'][i],4,u+i*.1)
 }else if(f.effect==='polar'){
 for(let i=0;i<3;i++)ringFx(p,r*(1+i*.35),2*s,i===1?'#fff':color,6,Math.PI/2)
 }else if(f.effect==='aurora'){
 flareFx(p,16,r*1.75,color,u*.65);ringFx(p,r,2*s,'#fff1b7',8,-u)
 }else{
 const n=f.effect==='flux'?3:5;
 for(let i=0;i<n;i++){
 const angle=i*Math.PI*2/n+u*2;
 ink.beginPath();ink.arc(p.x,p.y,r*(i%2?.9:1.15),angle,angle+(n===3?1.35:.67));
 ink.lineWidth=3*s;ink.strokeStyle=i===1?'#fff':color;ink.stroke()
 }
 }
}
function paintSkills(dt){
 stepRecovery(dt);
 if(!bursts.length){if(!skillCanvas.hidden)skillCanvas.hidden=true;return}
 const scalePx=clamp(Math.min(devicePixelRatio,Math.sqrt(2400000/(innerWidth*innerHeight))),1,2);
 const width=Math.round(innerWidth*scalePx),height=Math.round(innerHeight*scalePx);
 if(skillCanvas.width!==width||skillCanvas.height!==height){
 skillCanvas.width=width;skillCanvas.height=height
 }
 ink.setTransform(width/innerWidth,0,0,height/innerHeight,0,0);
 skillCanvas.hidden=!!player.blur||!player.hp;
 ink.clearRect(0,0,innerWidth,innerHeight);
 const scale=clamp(innerHeight/850,.85,1.6);
 ink.lineCap=ink.lineJoin='round';
 for(let i=bursts.length-1;i>=0;i--){
 const f=bursts[i],u=f.age/f.life;
 if(u>=1){bursts.splice(i,1);continue}
 f.age+=dt;
 if(skillCanvas.hidden)continue;
 ink.save();ink.globalAlpha=Math.min(1,(1-u)*2);
 if(f.effect==='arc')arcFx(f,u,scale);
 else if(f.effect==='heal')healFx(f,u,scale);
 else shotFx(f,u,scale);
 ink.restore()
 }
}