const T=THREE,V=T.Vector3, rand=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let renderer,scene,cam,arms,eye,gun,flash,boxes=[],staticParts,lights,fx=[],materials,labels;
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry();
const {x:X,z:Z,spawn:SPAWN}=rules.arena;
const palettes=[
 ['#4588c8','#d1e9f6','#81909e','#235f83','#b44a34','#eeb044','#424f65'],
 ['#79b5d5','#ffdcaa','#d59964','#d69d69','#b15838','#fa4724','#824638'],
 ['#0c103e','#75459d','#333456','#334578','#633b78','#fd45ca','#252442']
];
// The center, side lanes and low cover are mirrored for equal spawn access.
const layouts=rules.maps;
function group(parent,x=0,y=0,z=0){let g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function material(color,glow=false){
 let key=color+glow;
 if(!materials.has(key))materials.set(key,glow?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color}));
 return materials.get(key)
}
function block(parent,x,y,z,w,h,d,color,glow=false,rot=0){
 let o=new T.Mesh(cube,material(color,glow));parent.add(o);
 o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=rot;return o
}
function part(x,y,z,w,h,d,c,rot=0,lit=false){
 const mat=new T.Matrix4().makeRotationZ(rot).scale(new V(w,h,d)).setPosition(x,y,z);
 (lit?lights:staticParts).push([mat,c]);
}
function combine(arr,lit,parent=scene){
 const m=new T.InstancedMesh(cube,material('#ffffff',lit),arr.length);
 arr.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(c))});
 parent.add(m);
}
// Batch rigid pieces locally so the legs and torso still animate independently.
function batchBody(parent){
 const batches=[[],[]];
 for(const m of [...parent.children]){
 if(m.geometry!==cube)continue;
 m.updateMatrix();
 batches[m.material.isMeshBasicMaterial?1:0].push([m.matrix,m.material.color]);
 parent.remove(m)
 }
 batches.forEach((arr,i)=>{if(arr.length)combine(arr,!!i,parent)})
}
function painting(w,h,fn){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;fn(cv.getContext('2d'));
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function sign(text,x,y,z,angle,width,height,color='#ffffff'){
 let key=text+color;
 if(!labels.has(key)){
 const map=painting(512,192,c=>{
 c.fillStyle=color;c.font='italic 900 144px Arial';c.textAlign='center';c.fillText(text,256,147,490);
 });
 labels.set(key,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.86}));
 }
 let o=new T.Mesh(plane,labels.get(key));scene.add(o);o.position.set(x,y,z);o.rotation.y=angle;o.scale.set(width,height,1)
}
function floorTexture(p){
 return painting(2048,2048,c=>{
 const scale=2048/(2*Z);c.translate(1024,1024);c.scale(scale,scale);
 c.fillStyle=p[2];c.fillRect(-Z,-Z,2*Z,2*Z);
 for(let i=0;i<65000;i++){
 c.fillStyle=i%2?'#ffffff23':'#10131b1f';
 c.fillRect(rand(-X,X),rand(-Z,Z),rand(.02,.1),.035)
 }
 if(stage!==1){
 for(let i=-Z;i<=Z;i+=3){
 c.fillStyle='#0b183a48';c.fillRect(-X,i,2*X,.026);c.fillRect(i,-Z,.026,2*Z);
 c.fillStyle='#ffffff33';c.fillRect(-X,i+.026,2*X,.022);c.fillRect(i+.026,-Z,.022,2*Z);
 for(let j=-Z;j<=Z;j+=3){
 c.fillStyle='#1e294859';c.fillRect(i+.1,j+.1,.06,.06);c.fillRect(i+2.84,j+2.84,.06,.06)
 }
 }}
 for(let s of [-1,1]){
 c.fillStyle=stage===2?'#36eaff':'#ffc457';
 c.fillRect(s*(X-2),-Z,.13,2*Z);c.fillRect(2-X,s*(Z-6),2*X-4,.1);
 for(let z=-Z;z<Z;z+=1.4)c.fillRect(s*3.8,z,.09,.75);
 c.fillStyle='#f6f5e5a0';c.save();c.rotate(s===1?0:Math.PI);
 for(let i=0;i<3;i++){
 const arrow=SPAWN-3-i*.47;
 c.beginPath();c.moveTo(-.7,arrow);c.lineTo(0,arrow-.31);c.lineTo(.7,arrow);c.lineWidth=.14;c.strokeStyle=c.fillStyle;c.stroke()
 }c.restore()
 }
 c.fillStyle='#121c34aa';c.shadowColor='#0c1424';c.shadowBlur=32;
 for(let b of boxes)c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
 c.shadowBlur=0;c.fillStyle=stage===2?'#10102477':'#15203952';
 c.beginPath();
 for(let {x,z,w,d,h} of boxes){
 let l=x-w/2,r=x+w/2,t=z-d/2,b=z+d/2,dx=h*.64,dz=h*.43;
 c.moveTo(l,t);c.lineTo(r,t);c.lineTo(r+dx,t+dz);c.lineTo(r+dx,b+dz);c.lineTo(l+dx,b+dz);c.lineTo(l,b);c.closePath()
 }
 c.fill();
 if(stage===2)for(let b of boxes){
 let grad=c.createRadialGradient(b.x,b.z,0,b.x,b.z,5);
 grad.addColorStop(0,b.x>0?'#4fd8ff88':'#fc35bf77');grad.addColorStop(1,'#00000000');c.fillStyle=grad;c.fillRect(b.x-5,b.z-5,10,10)
 }
 })
}
function terrace({x,z,w,d,h},i,p){
 const high=h>=4,night=stage===2;
 const rim=high?'#ffbf47':night?'#3affed':'#6aedff';
 const side=stage===1?(high?'#984b31':'#b76a45'):stage===0?(high?'#176174':'#38617c'):'#242747';
 // Separate the structural top, the luminous lip and the walking surface.
 // The last layer ends exactly at the collision height h.
 part(x,(h-.16)/2,z,w-.06,h-.16,d-.06,side);
 part(x,h-.0975,z,w,.145,d,rim,0,true);
 part(x,h-.02,z,w-.22,.04,d-.22,p[6]);
 for(let k=.4;k<h-.25;k+=stage===1?.52:1.05){
 part(x,k,z,w-.024,.072,d-.024,night?'#7754ca':p[6],0,night)
 }
 for(const s of [-1,1]){
 for(const t of [-1,1])part(x+s*(w/2-.115),(h-.16)/2,z+t*(d/2-.115),.22,h-.16,.22,p[6]);
 if(d>1&&w>1){
 const y=h-.46;
 for(const t of [-1,1]){
 part(x+t*.135,y,z+s*(d/2+.024),.34,.077,.045,rim,-t*.53,true);
 part(x+s*(w/2+.024),y+t*.095,z,.045,.077,.51,rim,0,true)
 }
 }
 }
 if(high&&w>3&&d>2){
 sign('H'+(i+1),x,h*.46,z+d/2+.05,0,1.5,.7,rim);
 sign('H'+(i+1),x,h*.46,z-d/2-.05,Math.PI,1.5,.7,rim)
 }
}
function cover(b,i,p){
 if(b.terrace)return terrace(b,i,p);
 const {x,z,w,d,h}=b,low=h<2,night=stage===2;
 let base=low?(stage===1?'#aa724e':'#53647a'):p[3+i%2],trim=p[6],accent=night?(x>0?'#4afaff':'#fc43db'):p[5];
 const capped=!low&&stage!==0;
 const wallHeight=capped?h-.15:h;
 part(x,wallHeight/2,z,w,wallHeight,d,base);
 for(let s of [-1,1]){
 for(let t of [-1,1])part(x+s*(w/2-.09),wallHeight/2,z+t*(d/2-.09),.23,wallHeight+.04,.23,trim);
 for(let y of [.13,h-.13]){
 part(x,y,z+s*d/2,w,.18,.09,trim);part(x+s*w/2,y,z,.09,.18,d,trim)
 }
 let offset=z+s*(d/2+.02),side=x+s*(w/2+.02);
 if(stage===0&&!low){
 for(let a=.4;a<w-.2;a+=.34)part(x-w/2+a,h/2,offset,.105,h-.42,.084,base);
 for(let a=.4;a<d-.2;a+=.34)part(side,h/2,z-d/2+a,.084,h-.42,.105,base);
 for(let k of [-1,1]){
 if(w<d)part(x+k*.76,h/2,offset,.07,h-.23,.15,'#abb5bd');
 else part(side,h/2,z+k*.76,.15,h-.23,.07,'#abb5bd');
 }
 }else{
 part(x,h*.7,offset,w,.13,.08,accent,0,night);part(side,h*.7,z,.08,.13,d,accent,0,night);
 for(let k of [-1,1])part(x+k*(w/2-.3),h*.45,offset,.08,h*.68,.07,trim);
 if(!low&&s===1){
 part(x,h-.105,z,w+.08,.15,d+.08,trim);part(x,h-.025,z,w-.32,.05,d-.32,base);
 if(stage===1){
 for(let u of [-1,1]){
 part(x,h*.79,z+u*(d/2+.04),w,.22,.08,'#eed195');
 part(x+u*(w/2+.04),h*.79,z,.08,.22,d,'#eed195')
 }
 }
 }
 }
 let code=low?'///':stage===0?(i%3===0?'RIFT':'C-'+(10+i)):stage===1?(x>0?'A':'B'):'N-'+(10+i);
 sign(code,x,h*.49,offset+s*.09,s<0?Math.PI:0,Math.min(2.6,w*.64),low?.46:.95,low?accent:'#f3eee0');
 sign(code,side+s*.09,h*.49,z,s*Math.PI/2,Math.min(2.6,d*.64),low?.46:.95,low?accent:'#f3eee0');
 }
}
function background(p){
 // Distant silhouetted landmarks surround the playable arena.
 for(let j=0;j<42;j++){
 let a=j*2.4,r=rand(52,76),x=Math.sin(a)*r,z=Math.cos(a)*r,h=rand(6,22);
 if(stage===1){
 let w=rand(6,16);for(let k=0;k<5;k++)part(x+k*.2,h*(k+.45)/5-1,z,w-k*.9,h*.246,w-k*1.1,k%2?'#ac542b':'#d47843',.05);
 }else if(stage===2){
 h=rand(10,44);part(x,h/2,z,6,h,6,'#161d49');
 part(x,h+1,z,4,3,4,'#393362');part(x,h+3,z,.18,6,.18,'#0c132f');
 let light=j%2?'#36dffa':'#ff50d7';
 part(x+2, h*.5,z, .32,h*.95,6.15,light,0,true);
 for(let k=1;k<h;k+=1.2)part(x,k,z,6.1,.21,6.1,k%3>1?'#626bb9':light,0,true)
 }else{
 h*=.45;part(x,h/2,z,9,h,9,'#87959c');part(x,h,z,9.3,.5,9.3,p[6]);
 for(let k=-3;k<=3;k+=1.3)part(x+k,h-1.3,z,.94,1,9.1,'#253a55');
 }
 }
 for(let s of [-1,1]){
 if(stage===0){
 let x=s*13,z=-s*(Z+9),c='#ec772a';
 for(let u of [-1,1]){
 part(x+u*4,6,z,.83,13,1.1,c,u*.29);part(x+u*4,6,z-4,.83,13,1.1,c,u*.29);
 part(x+u*4,3,z,1,1,1.3,'#393746');
 }
 part(x,12,z-2,24,1.1,5.3,c);part(x,15.2,z,.55,6,.7,c);part(x,12,z-2,19,.5,5.45,'#ffdf9a');
 part(x-5.6,15.3,z,12.5,.17,.18,c,.46);part(x+5.6,15.3,z,12.5,.17,.18,c,-.46);
 for(let u of [-1,1])part(x-s*8+u,9.5,z,.05,4,.05,'#101827');
 part(x-s*8,7.4,z,3,.5,1.1,'#eb8b21');
 part(-x,5,z,3,10,3,'#c5c2bb');part(-x,10,z,5,2,5,'#26425a');part(-x,11,z,5.6,.5,5.6,'#e7e8db');part(-x,13,z,.11,5,.11,'#36485a')
 }else if(stage===1){
 const back=s*(Z+6);
 part(10*s,4,-back,6,8,6,'#bf8651');part(10*s,8,-back,7,.6,7,p[6]);
 const dome=new T.Mesh(new T.DodecahedronGeometry(2.45,1),material('#ede6cf'));scene.add(dome);dome.position.set(10*s,9,-back);
 part(-8*s,6,back,.22,12,.22,p[6]);part(-8*s,9,back,3,.27,.27,p[6]);
 }
 for(let k=-5;k<=5;k++){
 let y=stage===2?1.4:3.7;
 for(let ax=0;ax<2;ax++){
 const dx=2*X/11,dz=2*Z/11;
 let x=ax?s*(X+.5):k*dx,z=ax?k*dz:s*(Z+.5);
 part(x,y/2,z,ax?1:dx,y,ax?dz:1,stage===1?'#cd935e':p[6]);
 part(x,y,z,ax?1.08:dx,.14,ax?dz:1.08,stage===2?'#44dbff':p[5],0,stage===2);
 part(x,y/2,z,ax?1.13:.18,y+.35,ax?.18:1.13,stage===2?'#333358':'#58606a');
 if(k%3===0&&stage!==2){
 part(x,y*.48,z,ax?1.05:3.45,y*.92,ax?4.05:1.05,stage===1?p[4]:'#627587');
 sign(s>0?'01':'02',ax?x-s*.6:x,1.9,ax?z:z-s*.6,ax?-s*Math.PI/2:s>0?Math.PI:0,2,1.5)
 }
 }
 }
 }
}
function setupWorld(){
 clearSkillFx();clearFires();
 if(!renderer){
 renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
 renderer.autoClear=false;
 }
 if(scene){
 for(let root of [scene,arms])root.traverse(m=>{
 if(m.isInstancedMesh)m.dispose();
 if(m.material?.map){m.material.map.dispose();m.material.dispose()}
 else if(m.material?.transparent)m.material.dispose();
 if(m.geometry&&m.geometry!==cube&&m.geometry!==plane)m.geometry.dispose()
 });
 for(let m of materials.values())m.dispose();
 }
 materials=new Map();labels=new Map();staticParts=[];lights=[];fx=[];
 scene=new T.Scene();arms=new T.Scene();cam=new T.PerspectiveCamera(72,1,.14,145);eye=new T.PerspectiveCamera(60,1,.01,5);
 resize();let p=palettes[stage];scene.background=new T.Color(p[1]);scene.fog=new T.Fog(p[1],22,stage===2?94:101);
 const skyMap=painting(16,512,c=>{
 let grad=c.createLinearGradient(0,145,0,261);grad.addColorStop(0,p[0]);grad.addColorStop(1,p[1]);c.fillStyle=grad;c.fillRect(0,0,16,512);
 });
 const sky=new T.Mesh(new T.SphereGeometry(105,32,32),new T.MeshBasicMaterial({side:T.BackSide,map:skyMap,fog:false}));scene.add(sky);
 for(let root of [scene,arms]){
 root.add(new T.HemisphereLight(stage===2&&root===scene?0xaabaff:0xe1f1ff,stage===1?0xf8b679:0xb8b8d4,1.72));
 let sun=new T.DirectionalLight(stage===2&&root===scene?0xff8ee6:0xfff0d6,2.12);sun.position.set(-7,10,-5);root.add(sun)
 }
 boxes=[];
 if(practice)return buildRange();
 for(let s of [1,-1])for(let [x,z,w,d,h] of layouts[stage])boxes.push({x:x*s,z:z*s,w,d,h});
 for(const s of [1,-1])for(const [x,z,w,d,h] of rules.terraces[stage])boxes.push({x:x*s,z:z*s,w,d,h,terrace:true});
 boxes.forEach((b,i)=>cover(b,i,p));background(p);
 let floor=new T.Mesh(new T.PlaneGeometry(2*Z,2*Z),new T.MeshLambertMaterial({map:floorTexture(p)}));
 floor.rotation.x=-Math.PI/2;scene.add(floor);
 combine(staticParts,false);combine(lights,true);
}
function resize(){
 if(!renderer)return;
 const aspect=innerWidth/innerHeight;
 renderer.setPixelRatio(renderScale*Math.min(devicePixelRatio,1.5,Math.sqrt(2200000/(innerWidth*innerHeight))));
 renderer.setSize(innerWidth,innerHeight,false);
 cam.aspect=eye.aspect=aspect;cam.updateProjectionMatrix();eye.updateProjectionMatrix()
}
window.addEventListener('resize',resize);
function soldier(team){
 let g=group(scene),body=group(g),dark='#182133',steel='#465368',c=team?'#e63a47':'#148dd7',light=team?'#ff7754':'#47ffff';
 const shadow=new T.Mesh(new T.CircleGeometry(.52,12),new T.MeshBasicMaterial({color:0x060a16,transparent:true,opacity:.33,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.014;g.add(shadow);
 const legs=[];
 for(let s of [-1,1]){
 let leg=group(body,s*.165,.83,0);legs.push(leg);
 block(leg,0,-.33,0,.245,.64,.27,dark);
 block(leg,0,-.5,.015,.26,.29,.28,steel);
 block(leg,0,-.36,-.12,.205,.2,.085,c);
 block(leg,0,-.735,-.045,.27,.17,.39,dark);
 block(body,s*.36,1.32,-.05,.21,.37,.28,c,false,s*.12);
 block(body,s*.363,1.46,-.05,.252,.17,.32,c,false,-s*.16);
 block(body,s*.37,1.432,-.05,.25,.046,.33,light,true,-s*.16);
 block(body,s*.217,1.78,0,.07,.196,.2,steel);
 block(body,s*.141,1.14,.31,.094,.15,.063,dark);
 block(body,s*.139,.892,.193,.202,.15,.07,dark);
 block(body,s*.135,1.846,.23,.048,.18,.024,dark);
 block(body,s*.31,1.15,-.29,.19,.2,.52,dark);
 }
 block(body,0,1.095,0,.52,.62,.35,dark);
 block(body,0,1.31,0,.58,.41,.4,c);
 block(body,0,1.34,-.19,.38,.19,.08,steel);
 block(body,0,1.01,0,.59,.12,.4,steel);
 block(body,0,1.25,.23,.42,.46,.15,steel);
 block(body,0,1.33,.32,.28,.05,.035,light,true);
 block(body,0,1.74,0,.435,.43,.42,dark);
 block(body,0,1.864,0,.466,.159,.462,c);
 block(body,0,1.95,0,.381,.046,.393,c);
 block(body,0,1.818,-.219,.46,.069,.115,c);
 block(body,0,1.72,.21,.27,.064,.04,steel);
 block(body,0,1.744,-.232,.399,.089,.05,light,true);
 const head=group(body,0,1.74,0);
 for(const m of [...body.children]){
 if(m.geometry===cube&&m.position.y>1.6){
 m.position.y-=head.position.y;head.add(m)
 }
 }
 const carried=group(body,.16,1.28,-.46);
 batchBody(body);batchBody(head);legs.forEach(batchBody);
 block(carried,0,0,0,.17,.2,.42,steel);
 return {g,body,legs,carried,head,shadow}
}
const effectColors={spread:'#ff9849',arc:'#35eaff',heal:'#4effac',comet:'#ff65c7'};
for(const w of rules.weapons)if(w.color)effectColors[w.effect]=w.color;
function accent(id){return effectColors[weapons[id].effect]||['#73ddff','#ff9440','#ae97ff'][id-2]}
function setBotWeapon(a){
 const {carried}=a.mesh,gear=a.kit[2];
 carried.clear();
 block(carried,0,0,0,.17,.2,gear?.77:.42,'#445069');
 if(gear){
 block(carried,0,.02,-.48,.11,.11,.26,'#14203a');
 block(carried,0,.07,0,.18,.047,.61,accent(gear.id),true)
 }
}
function dropModel(id,x,y,z){
 const g=group(scene,x,y+.32,z);
 if(id>=BOMB){
 const orb=pulseOrb(id);g.add(orb);orb.scale.setScalar(1.65)
 }else if(id===0){
 block(g,0,.03,0,.54,.17,.16,'#394964');
 block(g,-.17,-.14,0,.15,.23,.12,'#192439',false,-.25);
 block(g,0,.09,0,.52,.04,.17,'#73ddff',true)
 }else{
 const color=accent(id);
 block(g,0,0,0,.78,.17,.16,'#202c43');
 block(g,-.29,-.11,0,.13,.24,.115,'#394964',false,-.28);
 block(g,.46,.01,0,.34,.094,.104,'#415574');
 block(g,.08,-.11,0,.16,.17,.107,'#172439');
 block(g,-.01,.075,0,.69,.045,.172,color,true);
 block(g,-.04,.14,0,.19,.07,.092,'#455677');
 }
 for(let s of [-1,1])block(g,s*.073,.49,0,.205,.046,.042,'#c1fa39',true,s*.62);
 return g
}
let guide;
function drawThrowGuide(){
 if(guide?.parent!==scene)guide=null;
 if(slot!==3||!player.hp||throwTime>0||elapsed<bombReady){
 if(guide)guide.visible=false;
 return
 }
 if(!guide){
 guide=group(scene);
 for(let i=0;i<37;i++)block(guide,0,0,0,.054,.054,.054,'#ffdc72',true);
 }
 guide.visible=true;
 const pos=toVec(player),velocity=pulseVelocity();
 let done=false;
 for(let i=0;i<guide.children.length;i++){
 const dot=guide.children[i];
 dot.material=material(weapons[current].color,true);
 dot.visible=!done;
 if(done)continue;
 for(let j=0;j<4&&!done;j++)done=pulseSegment(pos,velocity,.0175);
 dot.position.copy(pos);dot.rotation.z=.785;
 dot.scale.setScalar(done?.16:Math.min(.083,.014+i*.006))
 }
}
function weaponModel(id){
 if(gun){
 gun.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry&&o.geometry!==cube)o.geometry.dispose()});
 arms.remove(gun)
 }
 const style=weapons[id].effect;
 gun=group(arms);let dark='#101828',edge='#303e53',metal='#566980',grip='#1d2939',lime=effectColors[style]||'#bdf636',paint=weapons[id].paint||['#637a92','#8994a2','#257888','#c66734','#768fc1','#af4a29','#19729b','#278575','#843e78'][id];
 const add=(x,y,z,w,h,d,c,l=false)=>block(gun,x,y,z,w,h,d,c,l);
 // Gauntlet, palm and fingers
 let fore=add(.056,-.203,.202,.147,.16,.5,edge);fore.rotation.x=.36;fore.rotation.y=.23;
 add(.045,-.158,.11,.177,.16,.135,dark).rotation.x=.4;
 add(.044,-.116,.1,.183,.09,.045,metal);
 add(.041,-.102,.08,.184,.046,.02,lime,true);
 add(0,-.09,.008,.137,.163,.17,grip);
 for(let i=0;i<3;i++)add(-.006,-.145+i*.04,-.069,.14,.033,.067,edge);
 add(-.071,-.052,.008,.054,.062,.17,metal).rotation.x=-.42;
 if(id>=BOMB){
 const core=group(gun,0,.045,-.018);
 block(core,0,0,0,.174,.174,.174,weapons[id].color,true);
 for(let x of [-1,1])for(let y of [-1,1])for(let z of [-1,1]){
 block(core,x*.054,y*.054,z*.054,.087,.087,.087,edge);
 block(core,x*.056,y*.054,z*.101,.058,.056,.011,metal)
 }
 block(core,0,0,.102,.077,.077,.012,dark,false,Math.PI/4);
 block(core,0,0,.11,.046,.046,.01,weapons[id].color,true);
 flash=group(gun);return
 }
 if(id===1){
 add(0,.035,0,.065,.31,.066,dark);add(0,.145,0,.106,.028,.17,metal);
 let shape=new T.Shape();shape.moveTo(-.048,0);shape.lineTo(-.049,.29);shape.lineTo(.044,.46);shape.lineTo(.054,0);shape.closePath();
 let blade=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.007,bevelSize:.005,bevelThickness:.006,bevelSegments:1}),material('#d0edfe'));
 blade.position.set(.004,.16,-.01);gun.add(blade);
 add(.006,.295,.009,.02,.27,.009,lime,true);flash=group(gun);return
 }
 let long=id>1,len=weapons[id].length||[.35,0,.48,.65,.77,.54,.61,.56,.72][id],w=style==='comet'?.19:long?.15:.114;
 add(0,.012,-len/2+.072,w*.95,.114,len,dark);
 add(0,.055,-len/2+.062,w,.093,len,paint);
 add(0,.087,-len/2+.06,w+.005,.038,len-.032,edge);
 add(0,.043,.07,w*.9,.083,.022,dark);
 add(0,.044,.084,w*.52,.038,.008,metal);
 add(0,.125,-len+.095,.02,.05,.02,dark);add(0,.131,-len+.106,.009,.02,.003,lime,true);
 for(let s of [-1,1]){
 add(s*w*.33,.116,.017,.031,.041,.043,dark);
 add(s*w*.33,.122,.04,.011,.012,.006,lime,true);
 add(s*w*.5,.027,-len*.49,.007,.013,len*.51,lime,true);
 for(let k=0;k<5;k++)add(s*w*.5,.059,.039-k*.019,.008,.038,.009,dark);
 }
 if(long){
 add(0,.012,-len,.09,.092,.245,dark);
 add(0,.001,-len+.12,w+.018,.14,.21,grip);
 for(let j=0;j<6;j++)add(0,.027,-len+.045+.034*j,w+.022,.127,.011,metal);
 if(style==='arc'||style==='heal'||style==='spread'){
 for(let side of [-1,1]){
 add(.091*side,.043,-len*.58,.052,.097,len*.85,paint);
 add(.092*side,.096,-len*.58,.023,.013,len*.69,lime,true);
 if(style==='arc')for(let j=0;j<4;j++)add(side*.092,.079,-.16-.076*j,.072,.074,.036,metal);
 }
 if(style==='heal'){
 add(0,.048,.088,.044,.012,.006,lime,true);
 add(0,.048,.088,.012,.044,.006,lime,true)
 }
 }
 if(weapons[id].color){
 for(let s of [-1,1]){
 add(s*.096,.038,-len*.47,.05,.091,len*.79,paint);
 const count=style==='flux'?6:style==='prism'?3:style==='polar'?4:8;
 for(let i=0;i<count;i++)add(s*.096,.09,-.08-i*len*.65/count,.038,.013,.026,lime,true)
 }
 }
 if(weapons[id].magnification>=3){
 add(0,.164,-.21,.147,.143,.38,dark);
 add(0,.164,-.015,.12,.12,.018,paint);
 add(0,.164,-.003,.087,.087,.012,lime,true,Math.PI/4)
 }else if(id>=3&&style!=='spread'){
 add(0,.123,-.17,.122,.04,.22,dark);
 for(let s of [-1,1])add(.055*s,.174,-.19,.017,.11,.11,edge);
 add(0,.234,-.19,.136,.022,.12,edge)
 }}
 batchBody(gun);
 gun.userData.poseReload=makeReloadRig(id,len,dark,edge,metal,grip,lime,paint);
 flash=group(gun,0,.052,-len-(long?.145:0));
 for(let i=0;i<3;i++)block(flash,0,0,0,.049,.215,.165,i?'#ffcb45':'#fff7bc',true,Math.PI*i/3);
 flash.visible=false
}
function pulseOrb(id){
 const g=group(scene);
 for(let i=0;i<3;i++){
 const ring=block(g,0,0,0,.28,.28,.041,i===0?'#fffada':weapons[id].color,true);
 ring.rotation.set(i*Math.PI/3,.6*i,i*.61)
 }
 return g
}
function pulseWave(pos,kind=BOMB){
 const obj=group(scene);obj.position.copy(pos);
 for(let i=0;i<3;i++){
 let ring=new T.Mesh(new T.TorusGeometry(1,.007,6,64),new T.MeshBasicMaterial({
 color:i?weapons[kind].color:'#fff3b0',transparent:true,depthWrite:false,opacity:.5
 }));
 ring.rotation.set(.35+i*.52,.2+i*.67,i);
 obj.add(ring)
 }
 for(let j=0;j<36;j++){
 const spark=block(obj,0,0,0,.013,.013,.085,j%2?weapons[kind].color:'#fff9d1',true);
 spark.position.randomDirection().multiplyScalar(rand(.35,1));spark.lookAt(pos)
 }
 obj.scale.setScalar(.1);fx.push({obj,t:.38,wave:true})
}
function trace(a,b,color){
 let obj=new T.Mesh(cube,material(color,true));
 obj.scale.set(.014,.014,a.distanceTo(b));obj.position.copy(a).lerp(b,.5);obj.lookAt(b);scene.add(obj);
 if(practice){
 obj.material=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false});
 fx.push({obj,t:.48,trail:true})
 }else fx.push({obj,t:.073})
}
function updateSight(viewZoom){
 const mag=weapons[current].magnification||0;
 const scoped=mag>=2&&viewZoom>.7&&player.hp>0;
 $('optic').hidden=!scoped;
 if(scoped)$('optic').style.opacity=reloadTime?reloadEase(viewZoom,.7,.96):1;
 if(scoped&&$('magnification').textContent!==mag+'×')$('magnification').textContent=mag+'×';
 $('reticle').hidden=!player.hp||slot===3;
 const gap=slot===0?5:Math.min(innerHeight*.14,2+dispersion()*innerHeight/(2*Math.tan(cam.fov*Math.PI/360)));
 $('reticle').style.setProperty('--gap',gap.toFixed(1)+'px');
 return scoped
}
function reloadProgress(now){
 if(!reloadTime||!player.hp||slot===0||slot===3)return 0;
 let left=reloadTime;
 if(net){
 const dt=Math.max(0,(now-net.reloadFrame)*.001);
 const target=Math.max(0,(net.reloadEnd-now)*.001);
 const predicted=net.reloadVisual-dt;
 // Correct packet jitter gradually. Never rewind a running animation.
 const correction=clamp((target-predicted)*(1-Math.exp(-dt*9)),-dt*.25,dt*.25);
 left=net.reloadVisual=dt>.25?Math.min(net.reloadVisual,target):Math.max(0,predicted+correction);
 net.reloadFrame=now
 }
 return clamp(1-left/weapons[current].reload,0,1)
}
function drawWorld(dt){
 renderFires();
 const blurred=player.blur>0&&player.hp>0;
 $('view').classList.toggle('blurred',blurred);
 $('flashStatus').hidden=!blurred;
 $('tags').hidden=blurred;
 drawThrowGuide();
 for(const d of drops){
 d.model.rotation.y=Math.atan2(player.x-d.x,player.z-d.z);
 d.model.position.y=d.y+.36+.05*Math.sin(elapsed*3)
 }
 for(let i=fx.length-1;i>=0;i--){
 let f=fx[i];f.t-=dt;
 if(f.trail)f.obj.material.opacity=clamp(f.t*2.5,0,1);
 if(f.wave){
 f.obj.scale.setScalar(5.5*(1-(f.t/.38)**2));
 for(const m of f.obj.children){
 if(m.geometry!==cube)m.material.opacity=Math.max(0,f.t*1.55);
 m.visible=m.getWorldPosition(new V()).distanceTo(cam.position)>.8
 }
 }
 if(f.t<0){
 if(f.trail)f.obj.material.dispose();
 if(f.wave)for(let m of f.obj.children)if(m.geometry!==cube){m.geometry.dispose();m.material.dispose()}
 scene.remove(f.obj);fx.splice(i,1)
 }
 }
 for(let a of units.slice(1)){
 if(a.board){updateTarget(a);continue}
 const {g,body,legs,head,shadow,carried}=a.mesh;g.visible=a.hp>0;if(!g.visible)continue;
 g.position.set(a.x,a.y,a.z);g.rotation.y=a.yaw;
 const flat=a.flat,tilt=flat*Math.PI/2;
 body.scale.y=1-.37*a.duck*(1-flat);
 legs[0].rotation.x=Math.sin(a.step)*(.53-.4*flat);legs[1].rotation.x=-legs[0].rotation.x;
 body.position.y=.045*Math.abs(Math.sin(a.step))*(1-flat)+.32*flat;
 body.position.z=Math.sin(tilt)*body.scale.y;
 body.rotation.x=-tilt+(a.cd>.32?.04:0);
 head.rotation.x=carried.rotation.x=tilt;
 head.position.z=.10*flat;
 carried.position.z=-.46+.34*flat;
 carried.position.y=1.28+.28*flat;
 shadow.scale.y=1+flat;
 }
 const bob=Math.sin(player.step),melee=current===1,k=melee?Math.sin(recoil*Math.PI):recoil;
 zoom+=((aim&&!melee&&slot!==3&&player.hp>0?1:0)-zoom)*Math.min(1,dt*14);
 const mag=weapons[current].magnification;
 const targetFov=mag?360/Math.PI*Math.atan(Math.tan(Math.PI/5)/mag):72-(weapons[current].zoom||21);
 const progress=reloadProgress(performance.now());
 const viewZoom=zoom*(1-reloadWindow(progress,0,.16,.83,1));
 cam.fov=72+(targetFov-72)*viewZoom;cam.updateProjectionMatrix();
 const scoped=updateSight(viewZoom);
 cam.position.set(player.x,eyeY(player)+.023*(1-.75*player.flat)*Math.sin(player.step*2),player.z);
 cam.rotation.set(pitch+recoil*(melee?0:.023),player.yaw,0,'YXZ');
 cam.updateMatrixWorld();
 const meter=$('reloadMeter');
 meter.hidden=!reloadTime||!player.hp;
 if(!meter.hidden)meter.firstElementChild.style.transform='scaleX('+progress+')';
 const drop=swapTime*2;
 // Ease the model below the edge as the full-screen optic takes over.
 const lower=mag>=2&&reloadTime?.48*reloadEase(viewZoom,.23,.7):0;
 gun.position.set((melee?.318:.218)*(1-viewZoom*.98)+.009*bob-(melee?k*.39:0),
 -.234+.007*Math.sin(2*player.step)-drop-lower+viewZoom*(current>=3?.027:.034)+(melee?-.11:.026*k),
 -.55+.06*k-viewZoom*.04);
 gun.rotation.set(.04+(melee?-.41:.16*k)-drop*1.3,
 (melee?-.36:.135)*(1-viewZoom),
 melee?-.38+k*1.83:-.052*(1-viewZoom)-drop);
 gun.userData.poseReload?.(progress);
 if(slot===3){
 const swing=Math.sin(Math.PI*throwTime/.34);
 gun.position.set(.238+.007*bob-.12*swing,-.238-drop+.107*swing,-.56-.24*swing);
 gun.rotation.set(-.18-swing*.92,-.29,-.26+swing*.25)
 }
 flash.visible=recoil>.67&&!melee;flash.rotation.z=rand(0,6.28);
 renderer.clear();renderer.render(scene,cam);
 if(player.hp>0&&!scoped){renderer.clearDepth();renderer.render(arms,eye)}
 paintSkills(dt)
}
