// Soft, premultiplied falloff for the healing motes.
function lightSprite(rgb){
 const tile=document.createElement('canvas');
 tile.width=tile.height=192;
 const ctx=tile.getContext('2d'),g=ctx.createRadialGradient(96,96,0,96,96,96);
 for(const [radius,alpha] of [[0,1],[.11,.83],[.3,.45],[.6,.12],[1,0]])
 g.addColorStop(radius,'rgba('+rgb+','+alpha+')');
 ctx.fillStyle=g;ctx.fillRect(0,0,192,192);
 return tile
}
const leafLight=lightSprite('0,221,128'),mintLight=lightSprite('126,255,206');
function glow(tile,x,y,w,h,alpha){
 const old=ink.globalAlpha;
 ink.globalAlpha=old*clamp(alpha,0,1);
 ink.drawImage(tile,x-w,y-h,w*2,h*2);
 ink.globalAlpha=old
}

// Paint the bloom once per drawing. Only transparent sprites are composited in combat.
function dischargeSprite(path,w,h){
 const tile=document.createElement('canvas'),p=new Path2D(path);
 const density=2;
 tile.width=w*density;tile.height=h*density;
 const ctx=tile.getContext('2d');
 ctx.scale(density,density);ctx.translate(w/2,h/2);
 ctx.fillStyle='#dcfcff';
 for(const [blur,color] of [[34,'#19729b'],[18,'#009bca'],[10,'#00c9ee'],[6,effectColors.arc],[2,'#8bf6ff']]){
 ctx.shadowColor=color;ctx.shadowBlur=blur*density;
 ctx.fill(p)
 }
 return tile
}

// Tapered ice-white ribbons. Each drawing starts at -200 and ends at 200.
// Narrow waists, detached flecks and breaks move between exposures.
const dischargeLinks=[
 `M-200 0 Q-184 -2 -165 -12 L-149 -10 Q-133 -14 -117 -37
 Q-108 -44 -102 -39 L-95 -13 Q-92 -6 -75 -9 L-72 -1 L-53 -2 L-35 9
 L-54 2 L-81 7 L-81 -2 Q-105 4 -105 -7 L-110 -26 Q-122 -24 -143 -6
 L-164 -4 Z
 M-26 12 Q-16 13 -8 19 L0 32 L19 27 L-2 43 L-12 23 Z
 M27 25 L48 6 L43 -1 L62 -1 Q75 -24 83 -22 L108 -13 L130 -17
 L155 2 Q162 7 173 4 L200 0 L161 13 L129 -12 L108 -6
 Q81 -18 75 -10 L65 4 L54 4 L56 9 Z
 M-49 18 Q-45 14 -40 20 L-44 22 Z M95 -27 L101 -23 L97 -23 Z`,
 `M-200 0 L-170 4 L-154 18 Q-139 27 -122 22 L-92 14 L-138 36
 L-160 25 Q-166 13 -173 10 Z
 M-83 11 L-65 -1 Q-57 -4 -48 -28 L-23 -23 L-3 -37
 Q13 -46 17 -32 Q19 -20 33 -21 L29 -7 L51 7 L22 -4 L23 -14
 Q11 -14 8 -28 L-20 -16 L-41 -17 Q-61 5 -83 11 Z
 M55 12 L70 18 Q84 24 89 38 Q95 24 115 20 L117 13 L144 11
 Q155 -6 170 -8 L200 0 L167 -2 L150 18 L126 19 L126 25
 Q101 29 90 51 L80 32 Z
 M-104 25 Q-101 21 -96 25 L-101 28 Z M34 11 L41 16 L37 16 Z`,
 `M-200 0 L-161 -7 Q-150 -6 -148 -18 L-145 -33 L-131 -28
 Q-115 -30 -98 -22 L-76 -6 Q-97 -17 -121 -17 L-139 -23
 Q-138 1 -155 -1 Z
 M-62 -2 Q-52 2 -44 0 L-32 14 L-44 9 Z
 M-34 19 Q-17 23 -9 39 Q11 20 27 22 L58 17
 L63 1 L77 0 Q83 -20 101 -31 L122 -19 L136 -18 L109 -12 L101 -19
 Q89 -12 83 7 L71 6 L65 26 L30 25 Q13 27 -8 53 L-22 28 Z
 M142 -16 L159 -8 Q176 -10 200 0 L159 -2 Z
 M-67 7 Q-61 5 -60 11 L-64 12 Z M113 -5 L120 -1 L115 0 Z`
].map(d=>dischargeSprite(d,480,184));

// Broken arcs wrap the second hit, leaving its center visible.
const dischargeHalo=dischargeSprite(`
 M-73 -42 L-78 -56 Q-59 -55 -60 -74 Q-63 -85 -42 -102
 Q-36 -112 -26 -103 L-9 -94 Q2 -85 8 -86 L20 -81
 L5 -82 L-22 -97 Q-32 -105 -41 -94 Q-60 -81 -57 -70
 L-55 -58 Q-54 -53 -70 -52 L-71 -41 Z
 M48 -77 L61 -86 L74 -74 L69 -65 Q69 -81 59 -80 Z
 M82 -71 Q91 -71 89 -65 Q84 -64 82 -71 Z
 M-83 10 L-84 21 Q-104 30 -91 41 L-85 47 Q-92 65 -88 76
 L-75 74 Q-60 80 -52 78 Q-43 77 -48 90
 Q-25 94 -18 84 L-4 77 L-16 89 Q-26 94 -48 95
 Q-55 92 -53 82 L-76 84 L-96 78 Q-83 43 -102 42
 L-111 42 Q-109 35 -89 21 Z
 M6 79 Q21 89 27 91 L40 88 L43 71 L44 96 L29 100 L13 91 Z
 M84 43 Q89 39 88 45 L85 47 Z`,300,300);

function createBolt(){
 return {pose:Math.floor(Math.random()*dischargeLinks.length),flip:Math.random()<.5?-1:1}
}
function arcFx(f,u,s){
 const a=projectFx(f.from.hp?toVec(f.from):f.a),b=projectFx(f.to.hp?toVec(f.to):f.b);
 if(!a||!b)return;
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 if(len<2)return;
 const beat=Math.floor(u*9),phase=u*9-beat;
 const flash=.91+.09*(1-phase)**2;
 const height=clamp(len/400,.43*s,1.32*s);
 const front=Math.min(1,u*11);
 ink.save();
 ink.translate(a.x,a.y);ink.rotate(Math.atan2(dy,dx));
 ink.scale(1,f.bolt.flip*(beat%2?-1:1));
 if(front<1){
 ink.beginPath();ink.rect(-len*.1,-100*height,len*(front+.1),200*height);ink.clip()
 }
 ink.globalAlpha*=flash*clamp((.78-u)*5,0,1);
 const link=dischargeLinks[(f.bolt.pose+beat)%dischargeLinks.length];
 const half=92*height*(1-.22*phase);
 ink.drawImage(link,-len*.1,-half,len*1.2,half*2);
 ink.restore();
 if(front<1)return;
 const radius=clamp(len*.18,32*s,78*s)*(.65+.4*Math.min(1,(u-.09)*7)+.16*u);
 ink.save();ink.translate(b.x,b.y);
 ink.rotate(f.bolt.flip*(.52*u+.2*Math.sin(beat*2))+(beat>=5?Math.PI:0));
 ink.scale(f.bolt.flip,1);
 ink.globalAlpha*=flash;
 ink.drawImage(dischargeHalo,-radius*1.5,-radius*1.5,3*radius,3*radius);
 ink.restore();
}

// Keep the numeric HP authoritative and ease only the restored segment.
// Damage and resets cancel the highlight.
let recovery=null;
function endRecovery(){
 if(!recovery)return;
 recovery=null;
 $('health').classList.remove('recovering');
 $('restored').style.opacity=0
}
function updateHealthBar(){
 if(recovery&&player.hp!==recovery.hp)endRecovery();
 if(!recovery)$('hpbar').firstChild.style.width=player.hp+'%'
}
function beginRecovery(gain){
 const from=Math.max(0,player.hp-gain);
 recovery={age:0,hp:player.hp,from};
 $('health').classList.add('recovering');
 const fill=$('restored').style;
 fill.left=from+'%';fill.width=(player.hp-from)+'%';
 fill.opacity=1;fill.transform='scaleX(0)';
 $('hpbar').firstChild.style.width=from+'%';
 // Avoid stacking several full-screen glows during repeated hits.
 const prev=bursts.find(f=>f.effect==='heal'&&!f.unit);
 if(prev){
 const next=Math.min(prev.age,.13);
 prev.offset+=prev.age-next;prev.age=next
 }else queueSkill('heal',.83,{offset:0})
}
function stepRecovery(dt){
 if(!recovery)return;
 if(!player.hp||player.hp!==recovery.hp||recovery.age>.82){endRecovery();return}
 recovery.age+=dt;
 const fill=$('restored').style;
 const t=1-(1-clamp(recovery.age/.23,0,1))**3;
 fill.transform='scaleX('+t+')';
 $('hpbar').firstChild.style.width=(recovery.from+(player.hp-recovery.from)*t)+'%';
 fill.opacity=clamp((.82-recovery.age)*2.4,0,1)
}
function healFx(f,u,s){
 const opacity=Math.min(1,u*7)*Math.pow(1-u,1.3);
 ink.globalCompositeOperation='lighter';
 const W=innerWidth,H=innerHeight;
 if(f.unit){
 if(!f.unit.hp||!visible(player,f.unit))return;
 const center=toVec(f.unit);center.y-=.48;
 const p=projectFx(center);if(!p)return;
 const r=clamp(H/Math.max(1,distance(player,f.unit)),10,110*s);
 glow(leafLight,p.x,p.y,r*.87,r*1.26,.78*opacity);
 for(let i=0;i<9;i++){
 const x=p.x+Math.cos(i*2.4+u*1.6)*r*.36,y=p.y+r*(.7-u*1.45-(i%4)*.14);
 glow(mintLight,x,y,3*s,7*s,opacity)
 }
 return
 }
 // Keep the center clear. Diffuse light and small rising streaks stay close
 // to the player's lower field of view, without a stream from the target.
 if(!recovery)return;
 const phase=u+f.offset/f.life;
 const strength=opacity*(.70+.3*Math.sin(Math.PI*u));
 for(const side of [-1,1]){
 const x=side<0?0:W;
 glow(leafLight,x,H*1.03,W*.52,H*.64,.78*strength);
 glow(leafLight,x,H*.83,W*.095,H*.55,.58*strength);
 glow(mintLight,x,H*1.04,W*.4,H*.18,.44*strength);
 for(let i=0;i<16;i++){
 const k=(i*.618+(side>0?.2:0))%1,travel=(phase*1.18+i*.223)%1;
 const px=x-side*(k*k*.37*W+Math.sin(i*7+travel*3)*10*s);
 const py=H*(1.02-travel*(.18+.29*(1-k)));
 const brightness=Math.sin(travel*Math.PI)*opacity;
 glow(mintLight,px,py,3.2*s,11*s,brightness*.66);
 glow(mintLight,px,py,1.4*s,3.5*s,brightness)
 }
 }
 glow(leafLight,W*.46,H*1.04,W*.68,H*.21,.39*strength)
}