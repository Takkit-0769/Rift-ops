// The view model samples a normalized clock. No per-frame mesh or material creation.
function reloadEase(t,a,b){
 const x=clamp((t-a)/(b-a),0,1);
 return x*x*(3-2*x)
}
function reloadWindow(t,a,b,c,d){
 return reloadEase(t,a,b)*(1-reloadEase(t,c,d))
}
function makeReloadRig(id,len,dark,edge,metal,grip,accent,paint){
 const kind=({comet:'heavy',spread:'cluster',arc:'core',heal:'core',prism:'core',flux:'compact',polar:'precision',aurora:'heavy'})[weapons[id].effect]||
 (id===0?'pistol':id===2?'compact':id===4?'precision':'rifle');
 const pistol=kind==='pistol',heavy=kind==='heavy',cluster=kind==='cluster',core=kind==='core';
 const wideArc=cluster||heavy||core||kind==='precision';
 const width=pistol?.075:heavy?.193:core?.123:.102;
 const height=pistol?.137:cluster?.14:heavy?.176:.184;
 const depth=pistol?.084:heavy?.162:.118;
 const z=pistol?-.006:heavy?-.224:kind==='compact'?-.154:-.19;
 const y=pistol?-.153:-.03;
 const cell=group(gun,0,y,z);
 const shell=group(cell,0,-height/2,0);
 const w=width/2,d=depth/2,h=height/2;
 block(shell,0,0,0,width,height,depth,grip);
 block(shell,0,h-.016,0,width+.006,.029,depth+.01,metal);
 block(shell,0,.012,0,width+.008,height*.62,depth+.005,paint);
 block(shell,0,-h+.016,0,width+.022,.033,depth+.018,dark);
 block(shell,0,-h+.017,0,width+.024,.007,depth+.02,accent,true);
 block(shell,0,.006,d+.005,width*.56,height*.45,.012,dark);
 block(shell,0,.006,d+.012,width*.16,height*.34,.003,accent,true);
 block(shell,-w-.005,.005,0,.009,height*.57,depth*.79,dark);

 for(let i=0;i<3;i++){
 const x=-w-.011,dy=.005+(1-i)*height*.15;
 if(cluster)block(shell,x,.005,(i-1)*.028,.008,.057,.017,accent,true);
 else block(shell,x,dy,0,.006,height*.084,depth*.57,accent,true);
 }
 // The carousel and the floating core have their own moving silhouettes.
 const dial=heavy?group(shell,-w-.017,0,0):null;
 if(heavy){
 for(const [r,x,c] of [[.101,0,edge],[.088,-.012,dark],[.059,-.024,paint],[.038,-.036,metal]]){
 const hub=new T.Mesh(new T.CylinderGeometry(r,r,.016,12),material(c));
 hub.rotation.z=Math.PI/2;hub.position.x=x;dial.add(hub)
 }
 for(let i=0;i<8;i++){
 const spoke=group(dial);spoke.rotation.x=i*Math.PI/4;
 block(spoke,-.028,.073,0,.009,.016,.032,accent,true)
 }
 block(dial,-.046,0,0,.005,.036,.036,accent,true).rotation.x=Math.PI/4
 }
 if(core){
 for(const sign of [-1,1]){
 block(shell,sign*(w+.01),.01,0,.018,.077,.077,edge).rotation.x=Math.PI/4;
 block(shell,sign*(w+.021),.01,0,.009,.061,.061,accent,true).rotation.x=Math.PI/4;
 block(shell,sign*(w+.027),.01,0,.004,.031,.031,'#efffff',true).rotation.x=Math.PI/4;
 block(shell,0,0,sign*(d+.008),.016,height*.7,.009,accent,true)
 }
 }
 // Clone before batching so the outgoing unit can lose its lights independently.
 const spent=cell.clone(),empty=material('#334763');
 spent.name='outgoing';cell.name='incoming';
 spent.traverse(part=>{
 if(part.isMesh&&part.material.isMeshBasicMaterial)part.material=empty
 });
 batchBody(spent.children[0]);batchBody(shell);
 gun.add(spent);spent.visible=false;
 // Segmented left glove. Fingers curl over the lower edge so the light strips remain visible.
 const hand=group(gun),fingers=group(hand);
 block(hand,0,0,0,.121,.078,.167,grip);
 block(hand,-.048,-.001,.001,.05,.083,.151,edge);
 block(hand,-.075,.009,.002,.012,.05,.105,metal);
 block(hand,-.082,.009,.003,.004,.01,.084,accent,true);
 for(let i=0;i<4;i++){
 const depth=(i-1.5)*.039;
 block(fingers,.032,.012,depth,.073,.057,.036,dark);
 block(fingers,.046,.036,depth,.059,.021,.032,metal);
 block(fingers,.076,.037,depth,.032,.062,.034,edge,false,-.14+i*.04)
 }
 block(hand,-.043,.045,.043,.049,.078,.059,edge,false,.35);
 block(hand,-.044,.081,.03,.046,.036,.063,metal,false,.19);
 const sleeve=block(gun,0,0,0,.131,.132,1,grip);
 const cuff=group(gun);
 block(cuff,0,0,0,.152,.146,.098,edge);
 block(cuff,0,0,-.037,.153,.147,.022,dark);
 block(cuff,0,0,.02,.154,.148,.011,accent,true);
 batchBody(hand);batchBody(cuff);batchBody(fingers);
 const rest=new V(-.068,-.119,-len+.159);
 const axis=new V(0,0,1),delta=new V(),anchor=new V(),offset=new V(),inverse=new T.Quaternion();
 function pose(t){
 const up=reloadWindow(t,0,.27,.71,1),reach=reloadWindow(t,.025,.23,.75,.96);
 const fall=wideArc?clamp((t-.17)/.39,0,1)**3:clamp((t-.14)/.31,0,1)**2;
 const bring=1-(wideArc?reloadEase(t,.21,.414):reloadEase(t,.29,.535));
 const swing=wideArc?reloadWindow(t,.17,.41,.5,.73):reloadWindow(t,.2,.46,.49,.73);
 const roll=reloadWindow(t,.25,.53,.56,.79);
 const pulse=reloadWindow(t,.7,.75,.76,.85);
 const step=reloadEase(t,.43,.76);
 const beat=cluster?reloadWindow(t,.56,.61,.62,.69):0;
 const twist=Math.sin(2*Math.PI*t)*up;
 let lift=.14,turn=.88,bank=-.31,tilt=.015; // Standard rifle
 let dx=-.22*swing,dy=-.102*swing,dz=.023*swing;
 let rx=.41*roll,ry=-.32*roll,rz=-.22*swing;
 switch(kind){
 case 'pistol':
 lift=.209;turn=.68;bank=-.68;tilt=.19;
 dx=-.183*swing;dy=-.025*swing;dz=-.062*swing;rx=.14*roll;rz=.41*roll;
 break;
 case 'compact':
 lift=.127;turn=.58;bank=-.86;tilt=.06;
 dx=-.186*swing;dy=-.043*swing;dz=-.024*swing;rz=-.36*swing;
 break;
 case 'precision':
 lift=.129;turn=.88;bank=-.14;tilt=.235;
 dx=-.244*swing;dy=-.126*swing;dz=.012*swing;rx=1.12*roll;ry=-.36*roll;
 break;
 case 'cluster':
 lift=.143;turn=1.03;bank=-.28;tilt=.018;
 dx=-.274*swing+.045*beat;dy=-.083*swing-.039*beat;rx=.15*swing;rz=.44*swing-.21*beat;
 break;
 case 'heavy':
 lift=.175;turn=.8;bank=-.2;tilt=.081;
 dx=-.30*swing;dy=-.107*swing;dz=.024*swing;ry=.43*roll;rx=-.32*swing;rz=.18*roll;
 dial.rotation.x=step*Math.PI;
 break;
 case 'core':
 lift=.159;turn=.73;bank=-.41;tilt=.076;
 dx=-.256*swing;dy=-.068*swing;dz=.017*swing;
 ry=-Math.PI*(1-reloadEase(t,.41,.68));rx=0;rz=-.23*swing;
 break
 }
 gun.position.x+=-.038*up+.016*twist;
 gun.position.y+=lift*up+.009*twist+.014*pulse+.006*beat;
 gun.position.z+=-(heavy?.241:.177)*up+.012*twist;
 gun.rotation.x+=tilt*up+.04*twist+.046*pulse+.024*beat;
 gun.rotation.y+=turn*up-.09*twist;
 gun.rotation.z+=bank*up-.13*twist+.058*pulse;
 inverse.copy(gun.quaternion).invert();
 // Move across the screen in camera space even while the body banks.
 // Separate screen lanes show both pieces during the handoff. Hide them only
 // beyond the frame edge. All poses are functions of t, including on reconnect.
 const enter=wideArc?.21:.29;
 spent.visible=t>(wideArc?0:.14)&&t<(wideArc?.55:.46);
 cell.visible=!spent.visible||t>=enter;
 if(spent.visible){
 const drift=wideArc?.105:-.047;
 delta.set(drift*fall,-.725*fall,.016*fall).applyQuaternion(inverse);
 spent.position.set(0,y,z).add(delta);
 spent.rotation.set(-.84*fall,.32*fall,.27*fall)
 }
 const out=reloadEase(t,wideArc?.025:.14,enter);
 dx*=out;dy=dy*out-.51*out*bring;dz*=out;
 rx*=out;ry*=out;rz*=out;
 delta.set(dx,dy,dz).applyQuaternion(inverse);
 cell.position.set(0,y,z).add(delta);
 cell.rotation.set(rx,ry,rz);
 if(pistol&&!reach){hand.visible=cuff.visible=sleeve.visible=false;return}
 hand.visible=cuff.visible=sleeve.visible=true;
 if(pistol)rest.set(-.29,-.62,-.18);
 offset.set(-w-.006,-height-.014,.002);
 if(core)offset.y-=.046*swing;
 else offset.applyQuaternion(cell.quaternion);
 offset.add(cell.position);
 const grasp=reloadWindow(t,.06,wideArc?.26:.32,.75,.96);
 hand.position.copy(rest).lerp(offset,grasp);
 hand.position.x-=.065*4*grasp*(1-grasp);
 hand.position.y-=.096*4*grasp*(1-grasp);
 hand.rotation.set(rx*.7,core?0:ry*.66,rz*.8-.16*(1-reach));
 fingers.rotation.z=.27*reach;
 // Anchor the opposite end of the sleeve below the screen, not to the rotating body.
 anchor.set(-.46,-.57,-.14).sub(gun.position).applyQuaternion(inverse);
 delta.subVectors(anchor,hand.position);
 sleeve.position.copy(hand.position).addScaledVector(delta,.5);
 sleeve.scale.z=delta.length();
 sleeve.quaternion.setFromUnitVectors(axis,delta.normalize());
 cuff.quaternion.copy(sleeve.quaternion);
 cuff.position.copy(hand.position).addScaledVector(delta,.107)
 }
 return pose
}
