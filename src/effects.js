// Fire zones use one instanced mesh each, sharing geometry and materials.
const fireZones=new Map();
const flameShape=new T.ConeGeometry(.62,1,5);
function firePatch(center){
 const pos=[0,0,0],faces=[];
 // Clip the glowing footprint at cover and at the edges of raised platforms.
 for(let i=0;i<=96;i++){
 const theta=i*Math.PI/48,d=new V(Math.cos(theta),0,Math.sin(theta));
 let r=Math.min(fireSpec.radius,wall(center,d));
 for(let t=.12;t<r;t+=.12){
 const x=center.x+d.x*t,z=center.z+d.z*t;
 if(Math.abs(x)>X||Math.abs(z)>Z||(center.y>.1&&!boxes.some(b=>Math.abs(b.h-center.y)<.1&&overlaps(x,z,b,0)))){
 r=t;break
 }
 }
 pos.push(d.x*r,0,d.z*r);
 if(i)faces.push(0,i+1,i)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setIndex(faces);
 return geo
}
const floorGlow=new T.MeshBasicMaterial({color:'#ff591d',transparent:true,opacity:.32,depthWrite:false});
function addFire(key,center,ttl){
 const root=group(scene,center.x,center.y,center.z);
 const circle=new T.Mesh(firePatch(center),floorGlow);root.add(circle);
 const flames=new T.InstancedMesh(flameShape,material('#ffffff',true),128);
 flames.frustumCulled=false;root.add(flames);
 const particles=[];
 for(let i=0;i<64;i++){
 const angle=i*2.4,r=fireSpec.radius*(i<24?.97:Math.sqrt((i-24)/40)*.95);
 const x=r*Math.cos(angle),z=r*Math.sin(angle);
 const ray=new V(x,0,z),len=ray.length();
 if(len&&wall(center,ray.normalize())<len)continue;
 if(Math.abs(x+center.x)>X||Math.abs(z+center.z)>Z||
 (center.y>.1&&!boxes.some(b=>Math.abs(b.h-center.y)<.1&&overlaps(x+center.x,z+center.z,b,0))))continue;
 const idx=particles.length*2;
 flames.setColorAt(idx,new T.Color(i%3?'#ff6526':'#ff3922'));
 flames.setColorAt(idx+1,new T.Color('#ffda54'));
 particles.push({x,z,phase:angle})
 }
 flames.count=particles.length*2;
 fireZones.set(key,{root,circle,flames,particles,center,born:elapsed+ttl-fireSpec.duration,next:0})
}
function removeFire(key){
 const f=fireZones.get(key);
 f.root.removeFromParent();f.circle.geometry.dispose();f.flames.dispose();fireZones.delete(key)
}
function clearFires(){for(const key of fireZones.keys())removeFire(key)}
function stepFires(){
 for(const [key,f] of fireZones){
 const age=elapsed-f.born+1e-8;
 if(age>=fireSpec.duration){removeFire(key);continue}
 if(age<f.next)continue;
 f.next+=fireSpec.interval;
 for(const u of units){
 if(!u.team||!u.hp||Math.abs(u.y-f.center.y)>=1.25||distance(u,f.center)>=fireSpec.radius)continue;
 const ray=toVec(u).sub(f.center),len=ray.length();
 if(wall(f.center,ray.normalize())>=len)damage(player,u,fireSpec.damage)
 }
 }
}
const ember=new T.Object3D();
function renderFires(){
 for(const f of fireZones.values()){
 const t=elapsed-f.born,fade=clamp((fireSpec.duration-t)*5,0,1);
 let i=0;
 for(const {x,z,phase} of f.particles){
 const h=(.81+.32*Math.sin(12*t+phase)+.16*Math.cos(17*t+phase))*fade;
 ember.rotation.set(.12*Math.sin(phase),phase,.18*Math.cos(t*7+phase));
 ember.position.set(x,.48*h,z);ember.scale.set(.48*fade,h,.48*fade);
 ember.updateMatrix();f.flames.setMatrixAt(i++,ember.matrix);
 ember.position.y=.26*h;ember.scale.set(.54*fade,h*.53,.54*fade);
 ember.updateMatrix();f.flames.setMatrixAt(i++,ember.matrix)
 }
 f.flames.instanceMatrix.needsUpdate=true
 }
}
function updateBriefing(remaining){
 const progress=clamp(1-remaining/rules.loadingSeconds,0,1);
 $('progressFill').style.width=progress*100+'%';
 $('loadPercent').textContent=Math.floor(progress*100)+'%';
 $('loadTimer').textContent=Math.ceil(remaining)+' 秒后开始'
}
function startBriefing(){
 show('loading');
 $('briefMap').style.setProperty('--y',[.5,50,99.5][stage]+'%');
 $('briefTitle').textContent=mapNames[stage];
 $('briefTeam').textContent=(net?formatMode(room.size):'3V3')+'　/　'+(player.team?'红队':'蓝队')+'　/　'+clockText(timeLeft);
 updateBriefing(rules.loadingSeconds);
 if(net)return;
 const end=performance.now()+rules.loadingSeconds*1000;
 function advance(){
 if(mode!=='loading'||net)return;
 const remaining=(end-performance.now())/1000;
 updateBriefing(remaining);
 if(remaining>0){requestAnimationFrame(advance);return}
 resume();$('capture').hidden=!!document.pointerLockElement
 }
 requestAnimationFrame(advance)
}
