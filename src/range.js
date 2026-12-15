// This personal practice session never joins a room or changes the match economy.
const padZ=21,faceSize=2.26,faceY=1.68;
function newPractice(variant='fixed'){
 return {variant,motionTime:0,test:0,shots:0,hits:0,focus:1,lastHit:null,revision:0}
}
function buildRange(){
 scene.background=new T.Color('#101d32');
 scene.fog=new T.Fog('#122137',25,92);
 const navy='#152538',edge='#304861',ice='#80e9ff',lime='#c1fa39';
 const floorMap=painting(2048,2048,c=>{
 c.fillStyle='#253849';c.fillRect(0,0,2048,2048);
 c.fillStyle='#314658';c.fillRect(0,1468,2048,580);
 for(let i=0;i<2048;i+=64){
 c.fillStyle='#162739';c.fillRect(i,0,2,2048);c.fillRect(0,i,2048,2);
 c.fillStyle='#536475';c.fillRect(i+2,0,1,2048);c.fillRect(0,i+2,2048,1)
 }
 for(let i=0;i<2048;i+=128)for(let j=0;j<2048;j+=128){
 c.fillStyle='#7891a4';c.fillRect(i-4,j,10,2);c.fillRect(i,j-4,2,10)
 }
 c.fillStyle='#0a192b';c.fillRect(0,1456,2048,34);
 for(let i=0;i<2048;i+=30){
 c.fillStyle=i%120?'#9dc5d4':lime;c.beginPath();c.moveTo(i,1461);c.lineTo(i+14,1461);c.lineTo(i+25,1485);c.lineTo(i+11,1485);c.fill()
 }
 for(let i=-2;i<=2;i++){
 const x=1024+240*i;
 c.fillStyle='#5c8a9b';c.fillRect(x-1,0,3,1456);
 for(let z=64;z<1456;z+=32)c.fillRect(x-9,z,20,2)
 }
 c.strokeStyle=lime;c.lineWidth=3;
 c.beginPath();c.arc(1024,1024+padZ/60*2048,50,0,Math.PI*2);c.stroke()
 });
 const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshLambertMaterial({map:floorMap}));
 floor.rotation.x=-Math.PI/2;scene.add(floor);
 // A single batch for the ribs, light strips and lane markings.
 part(0,13,0,51,.5,61,navy);
 for(const side of [-1,1]){
 part(side*25.3,6,0,.6,14,61,navy);
 part(0,6,side*30.3,51,14,.6,navy);
 for(let i=-4;i<=4;i++){
 const x=i*5.5;
 part(x,5.5,side*29.91,5.3,11,.15,i%2?'#23364d':'#1e3047');
 part(x,1.4,side*29.73,5.24,2.8,.27,edge);
 part(x,2.86,side*29.7,5.16,.08,.1,ice,0,true);
 part(x,10.4,side*29.72,5.18,.11,.13,ice,0,true)
 }
 for(let z=-27;z<=27;z+=6){
 part(side*24.8,5,z,.36,10,5.8,edge);
 part(side*24.4,5,z-3,.7,11,.6,navy);
 part(side*24.02,6,z-3,.08,7,.1,ice,0,true);
 part(side*22.7,10.9,z-3,5.8,.8,.75,edge,side*Math.PI/4);
 part(side*24.55,2,z,.22,.12,5.4,ice,0,true)
 }
 for(const x of [4,14,21]){
 part(side*x,12.5,0,1.4,.6,60,edge);
 for(let z=-27;z<30;z+=6)part(side*x,12.15,z,.64,.12,5.25,ice,0,true)
 }
 for(let i=0;i<10;i++)part(side*23,.45,27-6*i,1,.9,5.6,navy);
 for(let i=0;i<5;i++)part(side*(8.8+i*.64),9,-29.65,.34,2,.12,lime,-.4,true)
 }
 for(let i=-4;i<=4;i++){
 const x=i*5.5;
 part(x,4.7,-29.7,5.2,3.4,.12,'#101c30');
 for(let j=0;j<7;j++)part(x,3.2+j*.48,-29.6,5.1,.16,.1,'#2d435e');
 for(let s of [-1,1])part(x+s*2.58,4.7,-29.55,.055,3.32,.05,ice,0,true)
 }
 for(let i=-4;i<=4;i++)part(0,12.76,i*6,50,.55,.8,'#111f31');
 sign('RIFT   /   RANGE',0,9,-29.64,0,14,2.1,'#e1fcff');
 sign('RIFT   /   OPS',0,6.5,29.64,Math.PI,13,2.4,ice);
 combine(staticParts,false);combine(lights,true)
}
function rangeRoster(){
 const all=[unit(0,padZ,0,'你',0)];
 for(const [x,z,name,color] of [[-5.6,12,'A','#50e6ff'],[0,3.5,'B','#c1fa39'],[11,-5,'C','#ff9860']]){
 const a=unit(x,z,1,name,all.length,false);
 const g=group(scene,x,0,z);
 block(g,0,.09,0,2.6,.18,1.1,'#091622');
 block(g,0,.14,.56,2.18,.045,.025,color,true);
 block(g,0,.48,-.19,.28,.85,.26,'#63778a');
 block(g,0,faceY,-.1,faceSize+.16,faceSize+.16,.18,'#0c1627');
 for(const s of [-1,1]){
 block(g,s*(faceSize/2+.045),faceY,0,.048,faceSize+.12,.024,color,true);
 block(g,0,faceY+s*(faceSize/2+.045),0,faceSize+.14,.048,.024,color,true)
 }
 batchBody(g);
 const texture=painting(512,512,()=>{});
 const face=new T.Mesh(plane,new T.MeshBasicMaterial({map:texture,fog:false}));
 face.scale.set(faceSize,faceSize,1);face.position.y=faceY;g.add(face);
 a.board={g,texture,face,color,homeX:x,homeZ:z,maxHp:a.hp,marks:[],impacts:0,dirty:true};
 if(practice.variant==='skills'){
 a.x=[-4.9,0,5.6][a.id-1];a.z=[11.9,11.5,9.2][a.id-1];
 g.position.set(a.x,0,a.z)
 }
 all.push(a)
 }
 return all
}
const motionProfiles=[[2.1,1.08],[3.75,.78],[5.3,.64]];
function moveTargets(dt){
 practice.motionTime+=dt;
 for(const a of units.slice(1)){
 const b=a.board,[width,speed]=motionProfiles[a.id-1];
 a.x=b.homeX+width*Math.sin(practice.motionTime*speed)*(a.id===2?-1:1);
 b.g.position.x=a.x
 }
}
function boardDistance(a,origin,dir){
 if(dir.z>=-1e-8)return Infinity;
 const t=(a.z-origin.z)/dir.z;
 if(t<0)return Infinity;
 return Math.abs(origin.x+t*dir.x-a.x)<=faceSize/2&&Math.abs(origin.y+t*dir.y-faceY)<=faceSize/2?t:Infinity
}
function drawFace(ctx,b){
 const size=ctx.canvas.width;
 ctx.save();ctx.scale(size/512,size/512);
 ctx.fillStyle='#112238';ctx.fillRect(0,0,512,512);
 for(let i=1;i<16;i++){
 ctx.fillStyle='#263b50';ctx.fillRect(i*32,0,1,512);ctx.fillRect(0,i*32,512,1)
 }
 function disc(x,y,r,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
 }
 for(const [r,c] of [[226,b.color],[217,'#e2eef5'],[186,'#142335'],[176,'#dde8f0'],[145,'#142335'],[117,'#41596a'],[111,'#142335'],[78,b.color],[63,'#172738'],[32,b.color]])disc(256,256,r,c);
 for(const x of [18,454])for(const y of [18,454]){
 ctx.fillStyle=b.color;ctx.fillRect(x,y===18?18:488,40,6);ctx.fillRect(x===18?18:488,y,6,40)
 }
 for(const [i,m] of b.marks.entries()){
 const x=m.x*512,y=m.y*512,latest=i===b.marks.length-1;
 disc(x,y,latest?15:11,'#030811');disc(x,y,latest?10:7,latest?'#ff426b':'#fff4aa');
 if(latest)disc(x,y,4,'white')
 }
 ctx.restore()
}
function updateTarget(a){
 const b=a.board;
 if(b.dirty){
 drawFace(b.texture.image.getContext('2d'),b);
 b.texture.needsUpdate=true;b.dirty=false
 }
 b.face.material.color.set(!a.hp?'#35465b':a.blur?'#7bb5d4':'#ffffff')
}
function recordImpact(a,end){
 const b=a.board;
 b.marks.push({x:.5+(end.x-a.x)/faceSize,y:.5-(end.y-faceY)/faceSize});
 if(b.marks.length>60)b.marks.shift();
 b.impacts++;b.dirty=true;
 practice.focus=a.id-1;practice.revision++
}
function rangeTags(){
 for(const a of units.slice(1)){
 const tag=a.tag,v=new V(a.x,faceY+faceSize/2+.19,a.z).project(cam);
 tag.hidden=v.z>=1||v.z<=-1||Math.abs(v.x)>1||Math.abs(v.y)>1;
 if(tag.hidden)continue;
 tag.style.left=(v.x*50+50)+'%';tag.style.top=(50-v.y*50)+'%';
 tag.style.color=a.board.color;tag.style.setProperty('--life',a.hp/a.board.maxHp*100+'%');
 const label=a.name+'  /  '+distance(player,a).toFixed(1)+' m  ·  '+(!a.hp?'恢复中':a.blur?'干扰中':a.hp+' HP');
 if(tag.firstChild.nodeValue!==label)tag.firstChild.nodeValue=label
 }
}