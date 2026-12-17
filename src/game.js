const weapons=rules.weapons;
weapons[1].cap=Infinity;
const bombMax=rules.bombMax,BOMB=weapons.length;
const [pulseSpec,fireSpec,flashSpec]=rules.throwables;
weapons.push(...rules.throwables.map(w=>({...w,cap:bombMax})));
const ARMOR=weapons.length;
const pouch=types=>({id:types[0]??BOMB,ammo:types.length,types});
function addThrows(a,id,count){
 a.kit[3]=pouch(a.kit[3].types.concat(Array(count).fill(id)));
 if(a===player&&slot===3&&current!==a.kit[3].id){
 current=a.kit[3].id;weaponModel(current)
 }
}
function cyclePouch(g){
 const i=g.types.findIndex(id=>id!==g.id);
 if(i<0)return false;
 Object.assign(g,pouch([...g.types.slice(i),...g.types.slice(0,i)]));
 return true
}
const item=id=>({id,ammo:weapons[id].cap});
const newKit=()=>[item(1),item(0),null,pouch([BOMB])];
let bombReady,pulses,drops,returnSlot,throwTime;
let practice=null;
let player,units=[],current,slot,coins,timeLeft,score,feed,elapsed,pitch,zoom,swapTime,reloadTime,cooldown,recoil,hurt,markTime,noticeTime;
let held=new Set(),shoot=false,aim=false,lastFrame=0,lastHUD=0,locked=false,incoming=0;
const colors=['#56e6ff','#ff6671'];
const unit=(x,z,team,name,id,avatar=!!id)=>({id,x,z,y:0,vy:0,team,name,hp:100,yaw:team?Math.PI:0,step:0,cd:0,dead:0,kills:0,deaths:0,safe:0,duck:0,path:[],plan:0,target:null,think:.5,side:id%2?1:-1,strafe:0,mesh:avatar?soldier(team):null,
 armor:0,blur:0,kit:newKit(),credits:0,loot:null,lootCheck:0,motion:0,prone:false,flat:0});
const eyeY=a=>a.y+1.68-.73*a.duck-.51*a.flat;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const toVec=a=>new V(a.x,eyeY(a),a.z);
const overlaps=(x,z,b,r)=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r;
function open(x,z,y=0,r=.34){
 if(practice)return Math.abs(x)<X-r&&z>13+r&&z<Z-r;
 return Math.abs(x)<X-r&&Math.abs(z)<Z-r&&!boxes.some(b=>y<b.h-.002&&overlaps(x,z,b,r))
}
function move(a,x,z,dt){
 let len=Math.hypot(x,z);if(!len)return;
 if(open(a.x+x,a.z,a.y))a.x+=x;
 if(open(a.x,a.z+z,a.y))a.z+=z;
 a.step+=len*2.18
}
// Slab intersections use the same cover dimensions as movement and bot vision.
function rayBox(o,v,x,y,z,w,h,d){
 let a=(x-w/2-o.x)/(v.x||1e-10),b=(x+w/2-o.x)/(v.x||1e-10),
 c=(z-d/2-o.z)/(v.z||1e-10),e=(z+d/2-o.z)/(v.z||1e-10),
 f=(y-o.y)/(v.y||1e-10),g=(y+h-o.y)/(v.y||1e-10);
 let near=Math.max(0,Math.min(a,b),Math.min(c,e),Math.min(f,g));
 return near<=Math.min(Math.max(a,b),Math.max(c,e),Math.max(f,g))?near:Infinity
}
function wall(o,v){
 let closest=80;
 for(let b of boxes)closest=Math.min(closest,rayBox(o,v,b.x,0,b.z,b.w,b.h,b.d));
 return closest
}
function visible(a,b){
 let origin=toVec(a),dir=toVec(b).sub(origin),len=dir.length();
 return wall(origin,dir.normalize())>=len
}
function notify(txt,d=1.35){$('notice').textContent=txt;noticeTime=d}
function damage(a,b,n){
 if(b.safe>0||!b.hp)return;
 const absorbed=Math.min(b.armor,n);
 b.armor-=absorbed;b.hp=Math.max(0,b.hp-n+absorbed);
 if(b===player){hurt=.55;incoming=Math.atan2(a.x-b.x,b.z-a.z)}
 if(a===player){
 markTime=.18;$('marker').style.color=b.hp?'white':'#c1fa39';beep(b.hp?740:1080,b.hp?.08:.26,.08)
 }
 if(b.board){
 if(!b.hp){b.dead=1.6;b.deaths++;a.kills++;b.blur=0}
 return
 }
 if(b.hp)return;
 b.dead=3;b.prone=false;b.deaths++;a.kills++;score[a.team]++;
 feed.unshift({a,b,t:elapsed});feed.length=Math.min(feed.length,4);
 if(a===player){coins+=300;notify('击败 '+b.name+'　+300 金币')}
 else {a.credits+=300;botShop(a)}
 if(b.kit[2])leaveItem(b,b.kit[2],underfoot(b));
 const ids=b.kit[3].types;
 for(const id of new Set(ids))leaveItem(b,{id,ammo:ids.filter(t=>t===id).length});
 b.blur=0;
 b.kit[1]=item(0);b.kit[2]=null;b.kit[3]=pouch([]);
 if(b===player){
 returnSlot=1;bombReady=0;equip(1,true);beep(211,.45,.06,'triangle',55)
 }else setBotWeapon(b)
}
function respawn(a){
 if(a.board){a.hp=a.board.maxHp;a.dead=0;return}
 let positions=[0,-5,5,-11,11,-15,15].map(x=>({x,z:(a.team?-1:1)*SPAWN}));
 function safety(p){return Math.min(...units.filter(u=>u.hp&&u.team!==a.team).map(u=>distance(p,u)),50)+rand(0,4)-(units.some(u=>u.hp&&distance(p,u)<2)?50:0)}
 let spawn=positions.map(p=>({...p,val:safety(p)})).sort((a,b)=>b.val-a.val)[0];
 Object.assign(a,{x:spawn.x,z:spawn.z,hp:100,safe:1.6,y:0,vy:0,yaw:a.team?Math.PI:0,target:null,path:[],plan:0,duck:0,step:0});
 for(const gear of a.kit.slice(0,3))if(gear)gear.ammo=weapons[gear.id].cap;
 a.loot=null;a.motion=0;a.flat=0;a.prone=false;
 if(a===player){pitch=0;notify('重生保护',1.5)}
}
function reload(){
 let w=weapons[current];
 if(slot!==3&&player.hp&&!reloadTime&&player.kit[slot].ammo<w.cap){reloadTime=w.reload;beep(260,.14)}
}
function equip(next,replaced=false){
 const gear=player.kit[next];
 if(!gear)return notify(emptySlot(next));
 if(next===3&&!gear.ammo)return notify('炸弹已用完　·　Tab 打开商店');
 if(slot===next&&!replaced&&(slot!==3||!cyclePouch(gear)))return;
 if(next===3&&slot!==3)returnSlot=slot;
 shoot=aim=false;slot=next;current=gear.id;swapTime=.2;reloadTime=recoil=throwTime=0;
 weaponModel(current);
 if(!player.hp)return;
 beep(280,.08);
 notify(slot===3?weapons[current].name+'　·　4 切换种类　左键投掷':weapons[current].name,slot===3?1.6:.55)
}
function cycleGear(){
 const order=[1,0,2,3].filter(s=>player.kit[s]&&(s!==3||player.kit[s].ammo));
 equip(order[(order.indexOf(slot)+1)%order.length])
}
const emptySlot=s=>s===1?'手枪栏为空　·　靠近手枪按 E 拾取':'主枪栏为空　·　Tab 购买或 E 拾取';
const gearSlot=id=>id>=BOMB?3:id===0?1:2;
function leaveItem(owner,gear,{x,y,z}=dropSpot(owner)){
 const model=dropModel(gear.id,x,y,z);
 drops.push({x,y,z,gear,owner,model,born:elapsed,expires:elapsed+rules.dropLifetime})
}
function replaceGun(owner,next,spot){
 const s=gearSlot(next.id),old=owner.kit[s];
 if(old)leaveItem(owner,old,spot);
 owner.kit[s]=next;
 if(owner===player)equip(s,true);
 else setBotWeapon(owner)
}
function dropCurrent(){
 if(slot!==1&&slot!==2)return notify('请先切换到手枪或主枪');
 shoot=aim=false;
 if(net){pushInput();send('drop');return}
 const old=player.kit[slot];
 leaveItem(player,old);player.kit[slot]=null;
 equip(player.kit[1]?1:player.kit[2]?2:0);
 notify('已丢下 '+weapons[old.id].name+'　·　E 拾回')
}
function underfoot(owner){
 const y=boxes.reduce((h,b)=>overlaps(owner.x,owner.z,b,.34)?Math.max(h,b.h):h,0);
 return {x:owner.x,y,z:owner.z}
}
function dropSpot(owner){
 if(underfoot(owner).y>0)return underfoot(owner);
 for(const turn of [0,.7,-.7,1.5,-1.5,2.28,-2.28,Math.PI]){
 const angle=owner.yaw+turn,x=owner.x-1.65*Math.sin(angle),z=owner.z-1.65*Math.cos(angle);
 if(open(x,z,0,.48)&&open((owner.x+x)/2,(owner.z+z)/2,0,.17)&&
 !drops.some(d=>distance(d,{x,z})<.95))return {x,y:0,z}
 }
 return underfoot(owner)
}
function inReach(a,d){
 if(!a.hp||elapsed>=d.expires||distance(a,d)>2.25)return false;
 const from=toVec(a),ray=new V(d.x,d.y+.28,d.z).sub(from),length=ray.length();
 return length<3.25&&wall(from,ray.normalize())>=length
}
function nearbyDrop(){
 let found=null,best=Infinity;
 for(const d of drops){
 if(!inReach(player,d))continue;
 const dir=new V(d.x-player.x,d.y+.28-eyeY(player),d.z-player.z).normalize();
 const s=gearSlot(d.gear.id);
 const penalty=s===3&&player.kit[3].ammo>=bombMax?10:s===1&&player.kit[1]?2:0;
 const rank=distance(player,d)-dir.dot(viewDirection())*2.4+penalty;
 if(rank<best){best=rank;found=d}
 }
 return found
}
function removeDrop(idx){
 scene.remove(drops[idx].model);drops.splice(idx,1)
}
function pickUp(a,d){
 const idx=drops.indexOf(d);
 if(idx<0||!inReach(a,d))return;
 if(d.gear.id>=BOMB){
 const take=Math.min(bombMax-a.kit[3].ammo,d.gear.ammo);
 if(!take)return notify('炸弹已满');
 addThrows(a,d.gear.id,take);d.gear.ammo-=take;
 if(!d.gear.ammo)removeDrop(idx);
 if(a===player)notify(weapons[d.gear.id].name+' +'+take);
 return
 }
 removeDrop(idx);
 replaceGun(a,d.gear,d);
 if(a===player)notify('已拾取 '+weapons[d.gear.id].name);
 else if(d.owner===player)notify(a.name+' 拾取了你的'+weapons[d.gear.id].name);
 a.loot=null;a.lootCheck=elapsed+2
}
function botShop(a){
 const value=weapons[a.kit[2]?.id]?.cost||0;
 const options=[2,3,a.id%2?6:7,8].filter(id=>weapons[id].cost>value&&weapons[id].cost<=a.credits);
 if(!options.length)return;
 const id=options.at(-1);
 a.credits-=weapons[id].cost;replaceGun(a,item(id));a.loot=null
}
function findLoot(a){
 const heldCost=weapons[a.kit[2]?.id]?.cost||0;
 let best=Infinity,target=null;
 for(const d of drops){
 if(d.y>0||gearSlot(d.gear.id)!==2||a.kit[2]?.id===d.gear.id)continue;
 if(d.owner===a&&(a.kit[2]||elapsed-d.born<6))continue;
 if(d.owner!==player&&weapons[d.gear.id].cost<=heldCost)continue;
 const dist=distance(a,d);
 if(dist>(d.owner===player?14:8)||elapsed-d.born<(d.owner===player?1.4:2))continue;
 const rank=dist-(d.owner===player?4:0);
 if(rank<best){best=rank;target=d}
 }
 return target
}
function viewDirection(){
 return new V(-Math.sin(player.yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(player.yaw)*Math.cos(pitch))
}
function cast(origin,direction,reach,size){
 let limit=Math.min(reach,wall(origin,direction)),hit=null;
 for(let a of units){
 if(a.team===player.team||a.hp<=0)continue;
 let dist=a.board?boardDistance(a,origin,direction):rayBox(origin,direction,a.x,a.y,a.z,size,2-.73*a.duck-.59*a.flat,size);
 if(dist<limit){limit=dist;hit=a}
 }
 return {hit,end:origin.clone().addScaledVector(direction,limit),limit}
}
function dispersion(){
 if(net)return player.dispersion??rules.spread.idle;
 const s=rules.spread,base=player.vy?s.air:s.idle+s.running*player.motion;
 return base*(1-s.crouch*player.duck)*(aim?s.ads:1)
}
function fire(){
 if(slot===3||!player.hp||reloadTime>0||cooldown>0||swapTime>0)return;
 const w=weapons[current],blade=current===1;
 const gear=player.kit[slot];
 if(!gear.ammo)return reload();
 cooldown=w.gap;recoil=1;player.safe=0;gear.ammo--;
 burst(.26,blade);
 let origin=toVec(player),hits=new Map();
 const theta=Math.random()*Math.PI*2,offset=blade?0:Math.sqrt(Math.random())*dispersion();
 const yaw=player.yaw+offset*Math.cos(theta),vertical=pitch+offset*Math.sin(theta);
 let start=new V(.2*(1-zoom),-.16,-.68).applyEuler(new T.Euler(pitch,player.yaw,0,'YXZ')).add(origin);
 const color=effectColors[w.effect]||'#ffe391';
 for(let i=0;i<(w.beams||1);i++){
 const angle=i*Math.PI/3,r=i?(aim?.054:.084):0;
 const dir=new V(0,0,-1).applyEuler(new T.Euler(vertical+r*Math.sin(angle),yaw+r*Math.cos(angle),0,'YXZ'));
 const {hit,end}=cast(origin,dir,blade?2.48:2*Math.hypot(X,Z)+1,blade?1.36:.83);
 if(!blade){
 trace(start,end,color);
 if(!i&&w.effect)showShotEffect(w,end);
 if(practice&&hit)recordImpact(hit,end)
 }
 if(hit)hits.set(hit,(hits.get(hit)||0)+w.damage)
 }
 if(practice&&!blade){
 practice.shots++;if(hits.size)practice.hits++;
 practice.lastHit=hits.size>0
 }
 for(let [hit,amount] of hits){
 if(hit.safe>0)continue;
 damage(player,hit,amount);
 if(w.effect==='heal'){
 const gain=Math.min(100-player.hp,w.healAmount);
 player.hp+=gain;showAbility('heal',player,hit,player,gain)
 }
 if(w.effect==='arc'){
 const origin=toVec(hit);
 const other=units.filter(u=>u.team&&u!==hit&&u.hp&&!u.safe&&origin.distanceTo(toVec(u))<w.arcRange&&visible(hit,u))
 .sort((a,b)=>origin.distanceTo(toVec(a))-origin.distanceTo(toVec(b)))[0];
 if(other){
 damage(player,other,w.arcDamage);
 showAbility('arc',player,hit,other,w.arcDamage)
 }
 }
 }
 if(!gear.ammo)reload()
}
function pulseVelocity(){
 const velocity=viewDirection().multiplyScalar(17);
 velocity.y+=4;
 return velocity
}
function launchPulse(){
 if(slot!==3||!player.hp||!player.kit[3].ammo||elapsed<bombReady)return;
 const kind=current;
 player.kit[3]=pouch(player.kit[3].types.slice(1));bombReady=elapsed+.8;throwTime=.34;player.safe=0;
 const obj=pulseOrb(kind);
 obj.position.copy(toVec(player));pulses.push({obj,kind,velocity:pulseVelocity(),age:0});
 if(player.kit[3].ammo&&current!==player.kit[3].id){
 current=player.kit[3].id;weaponModel(current)
 }
 notify(weapons[kind].name+'　·　投掷物剩余 '+player.kit[3].ammo+' 枚',.65);
 beep(360,.23,.07,'triangle',1100)
}
function pulseSegment(pos,velocity,dt){
 const delta=velocity.clone().multiplyScalar(dt);
 delta.y-=8*dt*dt;velocity.y-=16*dt;
 const step=delta.length(),d=delta.normalize();
 const edge=Math.min(d.y<0?-pos.y/d.y:Infinity,
 (X-Math.sign(d.x)*pos.x)/(Math.abs(d.x)||1e-8),(Z-Math.sign(d.z)*pos.z)/(Math.abs(d.z)||1e-8));
 const {limit}=cast(pos,d,edge,.94);
 pos.addScaledVector(d,step<limit?step:Math.max(0,limit-.025));
 return step>=limit
}
function stepPulses(dt){
 if(throwTime>0){
 throwTime=Math.max(0,throwTime-dt);
 if(!throwTime&&slot===3&&!player.kit[3].ammo)equip(returnSlot)
 }
 for(let i=pulses.length-1;i>=0;i--){
 const p=pulses[i],pos=p.obj.position;
 p.age+=dt;
 p.obj.rotation.x+=dt*6;p.obj.rotation.y+=dt*7;
 if(!pulseSegment(pos,p.velocity,dt)){
 p.obj.scale.setScalar(Math.min(1,p.age*5));continue
 }
 scene.remove(p.obj);pulses.splice(i,1);
 if(p.kind===BOMB+1){
 const y=boxes.reduce((h,b)=>overlaps(pos.x,pos.z,b,0)&&b.h<=pos.y+.03?Math.max(h,b.h):h,0);
 addFire(Symbol(),new V(pos.x,y+.035,pos.z),fireSpec.duration);
 burst(.23);continue
 }
 pulseWave(pos,p.kind);
 if(p.kind===BOMB+2){
 for(const u of units){
 if((!u.team&&u!==player)||!u.hp||u.safe)continue;
 const ray=toVec(u).sub(pos),range=ray.length();
 if(range<flashSpec.radius&&wall(pos,ray.normalize())>=range)u.blur=flashSpec.duration
 }
 beep(1140,.24,.045);continue
 }
 burst(.31);beep(145,.55,.19,'sine',32);
 const before=player.kills;
 for(let u of units){
 if(!u.team||!u.hp)continue;
 const ray=toVec(u).sub(pos),range=ray.length();
 if(range<pulseSpec.radius&&wall(pos,ray.normalize())>=range)damage(player,u,range<pulseSpec.innerRadius?pulseSpec.damage:pulseSpec.outerDamage)
 }
 const count=player.kills-before;
 if(count&&!practice)notify('脉冲炸弹　击败 × '+count+'　+'+count*300+' 金币')
 }
}
// Shortest paths over a precomputed walkable grid. Each bot reconsiders its route periodically.
let graph;
function paths(){
 graph=new Map();
 const stride=2*Z+1;
 for(let x=1-X;x<X;x++)for(let z=1-Z;z<Z;z++)if(open(x,z,0,.34))graph.set(x*stride+z,{x,z,links:[]});
 for(let [key,p] of graph)for(let delta of [1,-1,stride,-stride])if(graph.has(key+delta))p.links.push(graph.get(key+delta))
}
function closestNode(a){
 let best=Infinity,node;
 for(let p of graph.values()){
 let d=(p.x-a.x)**2+(p.z-a.z)**2;if(d<best){best=d;node=p}
 }
 return node
}
function route(a,b){
 let start=closestNode(a),end=closestNode(b),q=[start],prev=new Map([[start,null]]),path=[];
 for(let i=0;i<q.length&&q[i]!==end;i++)for(let n of q[i].links)if(!prev.has(n)){q.push(n);prev.set(n,q[i])}
 if(prev.has(end))for(let n=end;n!==start;n=prev.get(n))path.push(n);
 return path
}
function bot(a,dt){
 const skill=a.team?level:Math.min(1,level);
 a.plan-=dt;a.think-=dt;a.cd-=dt;a.strafe-=dt;
 if(a.loot&&!drops.includes(a.loot))a.loot=null;
 if(elapsed>=a.lootCheck){
 const loot=findLoot(a);
 if(a.loot!==loot){a.plan=0;a.loot=loot}
 a.lootCheck=elapsed+.32;
 if(loot&&inReach(a,loot)){pickUp(a,loot);a.plan=0}
 }
 if(a.think<=0||!a.target?.hp){
 let enemies=units.filter(b=>b.team!==a.team&&b.hp&&b.safe<=0);
 let best=Infinity,next=null;
 for(let b of enemies){
 let d=distance(a,b)+(visible(a,b)?0:35)+(a.target===b?-3:0);
 if(d<best){best=d;next=b}
 }
 if(next!==a.target){a.plan=0;a.cd=Math.max(a.cd,[.78,.5,.31][skill]);a.target=next}
 a.think=rand(.12,.29)
 }
 let b=a.target;if(!b&&!a.loot)return;
 let d=b?distance(a,b):Infinity,see=d<29&&visible(a,b),step=dt*[2.65,3.25,3.7][skill],dx=0,dz=0;
 if(see){
 a.yaw=Math.atan2(a.x-b.x,a.z-b.z);
 if(a.strafe<=0){a.side*=-1;a.strafe=rand(.45,1.3)}
 let advance=d>12?1:d<4?-.5:0;
 dx=-Math.sin(a.yaw)*advance+Math.cos(a.yaw)*a.side*.48;
 dz=-Math.cos(a.yaw)*advance-Math.sin(a.yaw)*a.side*.48;
 if(a.cd<=0){
 const gear=a.kit[2]||a.kit[1],w=weapons[gear.id];
 if(!gear.ammo){gear.ammo=w.cap;a.cd=w.reload;return}
 gear.ammo--;
 a.cd=rand(.35,.55)*[1.16,1,.91][skill]*clamp(w.gap/.245,.72,1.7);a.safe=0;
 let assist=!a.team&&level===0?.09:0;
 let chance=clamp([.48,.65,.76][skill]+assist-d*.013-b.duck*.065,.1,.9);
 let hit=Math.random()<chance;
 let from=toVec(a);from.y-=.34;let end=toVec(b);
 if(!hit){end.x+=a.side*.95;end.y+=rand(-1,1.1);end.z+=a.side*.85}
 else end.y-=.14;
 trace(from,end,effectColors[w.effect]||(a.team?'#ff7753':'#4af7ff'));
 if(distance(a,player)<22)burst(.09/(1+distance(a,player)*.12));
 if(hit){
 const power=w.effect==='spread'?(d<7?2.5:1.2):clamp(w.damage/36,.87,2.4);
 damage(a,b,Math.round([13,15,17][skill]*power));
 if(w.effect==='heal'){
 const gain=Math.min(100-a.hp,w.healAmount);
 a.hp+=gain;showAbility('heal',a,b,a,gain)
 }
 }
 }
 }
 if(!see||a.loot){
 const goal=a.loot||b;
 if(a.plan<=0||!a.path.length){a.path=route(a,goal);a.plan=rand(.65,1.12)}
 while(a.path.length&&distance(a,a.path.at(-1))<.23)a.path.pop();
 let p=a.path.at(-1)||goal;dx=p.x-a.x;dz=p.z-a.z;
 let len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
 if(!see){a.yaw=Math.atan2(-dx,-dz);a.cd=Math.max(a.cd,[.57,.36,.2][skill])}
 }
 for(let u of units)if(u!==a&&u.hp){
 let gap=distance(a,u);
 if(gap<1.15&&gap>.01){dx+=(a.x-u.x)*(1.15-gap)/gap;dz+=(a.z-u.z)*(1.15-gap)/gap}
 }
 move(a,dx*step,dz*step,dt)
}
function tick(dt){
 if(!practice)timeLeft=Math.max(0,timeLeft-dt);
 elapsed+=dt;
 for(let i=drops.length-1;i>=0;i--)if(elapsed+1e-8>=drops[i].expires)removeDrop(i);
 for(let a of units){
 a.safe=Math.max(0,a.safe-dt);a.blur=Math.max(0,a.blur-dt-1e-12);
 if(a.hp<=0){a.dead-=dt;if(a.dead<=0)respawn(a)}
 }
 if(practice?.variant==='moving')moveTargets(dt);
 stepPulses(dt);stepFires();
 if(!practice)for(let a of units.slice(1))if(a.hp>0&&!a.blur)bot(a,dt);
 swapTime=Math.max(0,swapTime-dt);cooldown=Math.max(0,cooldown-dt);recoil=Math.max(0,recoil-dt*(current===1?3:6.6));
 hurt=Math.max(0,hurt-dt*1.6);markTime-=dt;noticeTime-=dt;
 if(player.hp<=0)return;
 if(reloadTime>0){
 reloadTime=Math.max(0,reloadTime-dt);
 if(!reloadTime){player.kit[slot].ammo=weapons[current].cap;beep(530,.09)}
 }
 let a=player,key=k=>held.has(k)?1:0;
 a.duck+=((a.prone||key('ShiftLeft')||key('ShiftRight'))-a.duck)*Math.min(1,dt*16);
 a.flat+=(Number(a.prone)-a.flat)*Math.min(1,dt*11);
 let h=key('KeyD')-key('KeyA'),f=key('KeyW')-key('KeyS');
 let speed=(current===1?7.25:5.9)*(1-.5*a.duck-.25*a.flat)*(1-.25*zoom)*dt/(Math.hypot(h,f)||1);
 const oldX=a.x,oldZ=a.z;
 move(a,(Math.cos(a.yaw)*h-Math.sin(a.yaw)*f)*speed,(-Math.sin(a.yaw)*h-Math.cos(a.yaw)*f)*speed,dt);
 const ratio=Math.min(1,Math.hypot(a.x-oldX,a.z-oldZ)/(5.9*dt));
 a.motion+=(ratio-a.motion)*(1-Math.exp(-16*dt));
 a.vy-=22*dt;let ground=0;
 for(let b of boxes)if(overlaps(a.x,a.z,b,.34)&&b.h<=a.y+.002)ground=Math.max(ground,b.h);
 a.y+=a.vy*dt;
 if(a.y<=ground){a.y=ground;a.vy=0}
 if(shoot)fire()
}
const ctx=$('radar').getContext('2d');
function radar(){
 let c=ctx;c.clearRect(0,0,340,340);c.save();c.translate(170,170);c.scale(160/Z,160/Z);
 c.fillStyle='#2542568a';c.fillRect(-X,-Z,2*X,2*Z);
 for(let b of boxes){c.fillStyle=b.terrace?(b.h>=4?'#ffce68':'#60c5d68c'):b.h>2?'#bacdd991':'#c0d1dc52';c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d)}
 c.fillStyle='#c1fa39';
 for(const d of drops){
 c.save();c.translate(d.x,d.z);c.rotate(Math.PI/4);c.fillRect(-.56,-.56,1.12,1.12);c.restore()
 }
 c.save();c.translate(player.x,player.z);c.rotate(-player.yaw);
 c.fillStyle='#c2fa3938';c.beginPath();c.moveTo(0,0);c.lineTo(-7,-7);c.lineTo(7,-7);c.fill();
 c.fillStyle='#c1fa39';c.beginPath();c.moveTo(0,-1.38);c.lineTo(.97,.97);c.lineTo(0,.63);c.lineTo(-.97,.97);c.fill();c.restore();
 for(let a of units.slice(1))if(a.hp&&(a.team===player.team||distance(a,player)<9||visible(player,a))){
 c.fillStyle=colors[a.team];c.beginPath();c.arc(a.x,a.z,.76,0,Math.PI*2);c.fill();
 }
 c.restore()
}
function clockText(t){let s=Math.ceil(t);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function updateHud(){
 $('blue').textContent=score[0];$('red').textContent=score[1];$('clock').textContent=clockText(timeLeft);
 $('kills').textContent=player.kills;$('deaths').textContent=player.deaths;
 $('stance').hidden=!player.prone||!player.hp;
 $('armor').textContent='护甲 '+player.armor;
 $('armorBar').style.width=player.armor/rules.armors.at(-1).points*100+'%';
 $('hp').textContent='+ '+player.hp;$('money').textContent=practice?'免费商店':'◈ '+coins;updateHealthBar();
 $('hpbar').firstChild.style.background=player.hp>30?'var(--green)':'var(--red)';
 $('weapon').textContent=weapons[current].name;
 $('bombCount').textContent=player.kit[3].ammo;
 $('pistolSlot').textContent=player.kit[1]?'手枪':'空';
 $('primarySlot').textContent=player.kit[2]?'主枪':'空';
 for(let i=0;i<4;i++){
 const cell=$('slots').children[i];
 cell.classList.toggle('selected',i===slot);
 cell.classList.toggle('unavailable',!player.kit[i]||(i===3&&(!player.kit[3].ammo||elapsed<bombReady)))
 }
 const ammoLabel=slot===3?player.kit[3].types.filter(t=>t===current).length+'<small> 枚</small>':current===1?'∞':player.kit[slot].ammo+'<small style="font-size:.54em"> / '+weapons[current].cap+'</small>';
 if($('ammo').dataset.label!==ammoLabel){
 $('ammo').dataset.label=ammoLabel;$('ammo').innerHTML=ammoLabel
 }
 $('gearHint').textContent=reloadTime>0&&player.hp?'换弹中…':slot===3?'[4] 切换种类　[左键] 投掷　[TAB] 商店':slot===0?'[Q] 切换　 [TAB] 商店':'[R] 换弹　[F] 丢枪　[E] 拾取　[TAB] 商店';
 const near=nearbyDrop();$('pickup').hidden=!near;
 if(near){
 const s=gearSlot(near.gear.id),full=s===3&&player.kit[3].ammo>=bombMax;
 $('pickName').textContent=(full?'已满 · ':s!==3&&player.kit[s]?'换取 ':'拾取 ')+weapons[near.gear.id].name;
 $('pickOwner').textContent=near.owner.name+'掉落　·　'+near.gear.ammo+(s===3?' 枚':' 发')+'　·　'+Math.ceil(near.expires-elapsed)+' 秒后消失'
 }
 $('hit').style.opacity=hurt;$('marker').style.opacity=markTime>0?1:0;
 $('direction').style.opacity=Math.min(1,hurt*4);$('direction').style.transform='rotate('+(incoming+player.yaw)+'rad)';
 $('respawn').hidden=!!player.hp;
 if(!player.hp)$('respawn').innerHTML='已被击败<small>'+Math.ceil(player.dead)+' 秒后重生</small>';
 $('notice').hidden=noticeTime<=0;
 feed=feed.filter(f=>elapsed-f.t<4.3);
 let who=a=>'<span style="color:'+colors[a.team]+'">'+esc(a.name)+'</span>';
 let html=feed.map(f=>'<div>'+who(f.a)+'<b>击败</b>'+who(f.b)+'</div>').join('');
 if($('feed').dataset.last!==html){$('feed').innerHTML=html;$('feed').dataset.last=html}
 if(practice){rangeHud();updateTestHint()}else radar()
}
function tags(){
 if(practice)return rangeTags()
 for(let a of units.slice(1)){
 let tag=a.tag,v=new V(a.x,a.y+2.21-.73*a.duck-.59*a.flat,a.z).project(cam);
 tag.hidden=!a.hp||!player.hp||v.z>=1||v.z<=-1||Math.abs(v.x)>1||Math.abs(v.y)>1||!visible(player,a);
 if(tag.hidden)continue;
 tag.style.left=(v.x*50+50)+'%';tag.style.top=(50-v.y*50)+'%';tag.style.setProperty('--life',a.hp+'%');
 }
}
function frame(now){
 requestAnimationFrame(frame);if(mode!=='play'||!renderDue(now))return;
 let delta=Math.max(0,(now-lastFrame)*.001),dt=Math.min(.5,delta);lastFrame=now;
 if(net){renderNet(dt,now);return}
 if(delta>dt){if(!practice)timeLeft=Math.max(0,timeLeft-delta+dt);elapsed+=delta-dt}
 if(!dt)return;
 let n=Math.ceil(dt*90);
 for(let i=0;i<n;i++)tick(dt/n);
 drawWorld(dt);tags();if(now-lastHUD>36){lastHUD=now;updateHud()}
 if(!practice&&!timeLeft)finish()
}
requestAnimationFrame(frame);
function resetInput(){held.clear();shoot=aim=false}
function show(state){
 closeBoard();
 if(practice&&(state==='lobby'||state==='error')){
 practice=null;configurePractice(false)
 }
 mode=state;resetInput();
 if(state==='play')resetFrames();
 if(state!=='pause')$('graphics').hidden=true;
 $('capture').hidden=true;
 $('briefing').hidden=state!=='loading';
 if(net)pushInput()
 syncMusic();
 for(let s of ['lobby','shop','pause','result','error'])$(s).hidden=state!==s;
 $('hud').hidden=state!=='play';$('view').hidden=state==='lobby'||state==='error';
 if(state!=='play'&&document.pointerLockElement)document.exitPointerLock();
}
function lock(){
 if(document.pointerLockElement||mode!=='play')return;
 try{$('view').requestPointerLock()?.catch(()=>{})}catch{}
}
function resume(){
 show('play');lastFrame=performance.now();lock();updateHud()
}
function pause(){
 if(mode!=='play')return;
 $('where').textContent=practice?'靶场练习　/　不限时　/　'+practiceSummary():mapNames[stage]+'　/　'+(net?'联机对战仍在进行':levels[level])+'　/　剩余 '+clockText(timeLeft);
 show('pause')
}
function start(training=false,variant='fixed'){
 try{
 if(training){practice=newPractice(variant);configurePractice(true)}
 setupWorld();
 if(practice)units=rangeRoster();
 else{
 paths();
 units=[unit(0,SPAWN,0,'你',0),unit(-3.4,SPAWN-1,0,'流星',1),unit(3.4,SPAWN-1,0,'夜鹰',2),unit(0,-SPAWN,1,'赤焰',3),unit(-7,1-SPAWN,1,'猎影',4),unit(7,1-SPAWN,1,'蝰蛇',5)];
 }
 player=units[0];$('tags').replaceChildren();
 for(let a of units.slice(1)){
 let tag=document.createElement('div');tag.className='tag';tag.style.color=colors[a.team];tag.innerHTML=a.name+'<i></i>';$('tags').append(tag);a.tag=tag
 }
 score=[0,0];feed=[];timeLeft=practice?0:180;
 slot=returnSlot=1;bombReady=throwTime=0;pulses=[];drops=[];
 coins=elapsed=pitch=zoom=swapTime=reloadTime=cooldown=recoil=hurt=markTime=noticeTime=lastHUD=current=0;
 weaponModel(0);beep(420,.21);
 if(practice){
 if(practice.variant==='skills')testSkill(0);
 drawWorld(0);tags();resume();return
 }
 notify('蓝队　·　击败红队成员得分',2.3);
 drawWorld(0);tags();startBriefing()
 }catch(e){console.error(e.stack);show('error')}
}
function finish(){
 show('result');beep(score[0]>=score[1]?700:300,.45);
 const winner=leadingTeam(score),side=winner===0?'蓝队':'红队';
 $('outcome').textContent=winner===null?'双方平局':side+'胜利';
 showSoloMvp(winner,side);
 $('summary').innerHTML='<span style="color:var(--cyan)">蓝队</span>'+score[0]+' – '+score[1]+'<span style="color:var(--red)">红队</span>';
 $('details').textContent=mapNames[stage]+' / '+levels[level]+'　　个人击败 '+player.kills+'　阵亡 '+player.deaths+'　获得 '+player.kills*300+' 金币'
}
const shapes=[
 'M3 11h14V8h35v3h13v5H49v11h-7l-2-10H26l-5 13h-8l4-13H3Z',
 'M2 10l15 2 5-4h38v3h17v4H58l-2 3H44l5 10-8 2-6-12h-6l-3 11h-7l3-13H12L2 21Z',
 'M1 13h22l4-4h23l4 3h31v4H49v7H36l-2-6h-8l-5 10h-7l3-10L1 22ZM25 2h23v5H25Z',
 'M3 11h18l3-4h54v5H48v6H30l-4 10h-8l3-11H13L3 22Zm47 3h22v5H50Z',
 'M4 9h30l-3 8h-6l-5 11h-7l2-11H4ZM38 5h31l8 5H42l-4 5h36l-6 6H32Z',
 'M6 11h12l6-6h22l5 5h24v7H47l-6 5H30l-5-4-4 10h-9l4-12H6ZM29 11v4h5v5h4v-5h5v-4h-5V7h-4v4Z',
 'M1 8h32l3-3h18l5 5h22v5H61v4H30l-5-3h-6l-5 9H7l3-10H1Zm32 13h21v8H33Z',
 'M9 8h42l6 3h14v5H53l-7 5H33l-2 8h-8l1-9H10ZM37 22h8v7h-8Z',
 'M2 9h28V4h16v5h10l12 4h13v3H63l-8 4H31l-6 9h-7l2-10H2ZM40 21h9l2 7h-9Z',
 'M1 11h19l5-3h31l7 4h20v4H62l-6 4H34l-6 9h-8l2-9H10L1 24ZM27 1h25v5H27Z',
 'M1 10h49l4-3h13v5h17v4H69v4H33l-7 9h-8l2-9H9L1 23ZM20 2h27v6H20Zm18 20h15v7H38Z'
];
$('start').onclick=$('again').onclick=()=>start();
$('practice').onclick=$('switchRange').onclick=openRangeSelect;
$('resume').onclick=$('closeShop').onclick=resume;
document.querySelectorAll('.back').forEach(b=>b.onclick=()=>net?send('leave'):show('lobby'));
document.addEventListener('pointerlockchange',()=>{
 let was=locked;locked=!!document.pointerLockElement;
 if(locked)$('capture').hidden=true;
 if(locked&&mode!=='play')document.exitPointerLock();
 if(!locked&&was&&mode==='play'&&(!net||net.started))pause()
});
window.addEventListener('blur',()=>{resetInput();if(!net||net.started)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('contextmenu',e=>{if(mode==='play')e.preventDefault()});
window.addEventListener('keydown',e=>{
 if(!$('rangeSelect').hidden){
 if(e.code==='Escape'||e.code==='KeyM')closeRangeSelect();
 return
 }
 if(mode==='lobby'){
 if(e.code==='Escape')$('helpPanel').hidden=true;
 return
 }
 if(net&&!net.started)return;
 if((e.code==='Backquote'||e.key==='·')&&(mode==='play'||mode==='pause')){
 e.preventDefault();if(!e.repeat)toggleBoard();return
 }
 if(e.code==='Escape'&&!$('scoreBoard').hidden){e.preventDefault();closeBoard();return}
 if(e.code==='Tab'&&(mode==='play'||mode==='shop')){
 e.preventDefault();if(!e.repeat){if(mode==='shop')resume();else shop()}return
 }
 if(mode==='loading'){
 if(e.code==='Tab')e.preventDefault();
 if(e.code==='Escape'&&!net)show('lobby');
 return
 }
 if(e.code==='Escape'&&!e.repeat){
 if(mode==='shop')resume();else if(mode==='play')pause();return
 }
 if(practice&&!e.repeat&&e.code==='KeyM'&&['pause','play'].includes(mode))return openRangeSelect();
 if(practice&&mode==='play'&&e.code==='KeyT'&&!e.repeat)return resetPractice();
 if(mode!=='play'||(practice&&!$('scoreBoard').hidden))return;
 if(e.code==='ControlLeft'){
 e.preventDefault();
 if(!e.repeat&&player.hp){
 if(net)send('prone');
 else if(player.prone||!player.vy)player.prone=!player.prone
 }
 return
 }
 const hotkey=/^(?:Digit|Numpad)([1-4])$/.exec(e.code);
 if(hotkey||['Space','KeyW','KeyA','KeyS','KeyD','KeyQ','KeyR','KeyF','KeyE','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
 held.add(e.code);
 if(e.repeat||!player.hp)return;
 if(e.code==='Space'&&player.prone)return notify('轻按左 Ctrl 起身后再跳跃',.9);
 if(practice?.variant==='skills'&&e.code==='KeyV')return testSkill((practice.test+1)%testItems.length);
 if(practice&&e.code==='KeyG')return returnToPad();
 if(e.code==='KeyF')return dropCurrent();
 if(e.code==='KeyR')return net?send('reload'):reload();
 if(e.code==='KeyE'){
 const d=nearbyDrop();
 if(!d)return notify('附近没有可拾取的装备',.8);
 if(d.gear.id>=BOMB&&player.kit[3].ammo>=bombMax)return notify('炸弹已满');
 if(net)send('pickup',{value:d.key});else pickUp(player,d);
 return
 }
 if(net){netKey(e.code,hotkey);return}
 if(e.code==='Space'&&player.vy===0){player.vy=8.35;beep(110,.13,.03)}
 if(hotkey)equip(Number(hotkey[1])-1);
 if(e.code==='KeyQ')cycleGear();
});
window.addEventListener('keyup',e=>held.delete(e.code));
window.addEventListener('mousemove',e=>{
 if(mode!=='play'||!player.hp||(practice&&!$('scoreBoard').hidden))return;
 const factor=.000218*Number($('sens').value)*(1-zoom*(1-1/(weapons[current].magnification||1.96)));
 player.yaw-=e.movementX*factor;pitch=clamp(pitch-e.movementY*factor,-1.4,1.4)
});
$('view').addEventListener('mousedown',e=>{
 if(mode!=='play'||(net&&!net.started)||(practice&&!$('scoreBoard').hidden))return;
 lock();
 if(e.button===0&&player.hp){
 if(net){shoot=slot!==3;pushInput('click');return}
 if(slot===3)launchPulse();
 else{shoot=true;fire()}
 }
 if(e.button===2&&player.hp&&slot!==3&&current!==1)aim=!aim
});
window.addEventListener('mouseup',e=>{if(e.button===0){shoot=false;if(net)pushInput()}});
