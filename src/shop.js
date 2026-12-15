const departments=[
 [0,...Array.from({length:BOMB-2},(_,i)=>i+2).sort((a,b)=>weapons[a].cost-weapons[b].cost)],
 rules.throwables.map((_,i)=>BOMB+i),
 rules.armors.map((_,i)=>ARMOR+i)
];
let department=0,previewId=0;
const product=id=>id>=ARMOR?rules.armors[id-ARMOR]:weapons[id];
function productIcon(id){
 const w=product(id);
 const path=id>=ARMOR?'M43 1l14 5v8q0 10-14 17Q29 24 29 14V6ZM43 5l-10 4v5q0 8 10 13Z':
 id>=BOMB?['M43 1 57 9 57 23 43 31 29 23 29 9ZM45 5 35 18h7l-1 9 10-13h-7Z',
 'M42 1Q55 10 52 16L56 12Q60 30 43 31Q25 30 32 13L37 17Q35 9 42 1ZM43 16Q34 27 43 28Q50 27 43 16Z',
 'M43 0 47 11 59 16 47 20 43 32 39 20 27 16 39 11ZM29 2h5v5h-5ZM52 25h5v5h-5Z'][id-BOMB]:
 id===0?'M23 6h41v9H44l-5 4h-5l-2 10H21l5-14h-3Z':shapes[id-2];
 return '<svg aria-hidden="true" style="color:'+(w.color||effectColors[w.effect]||'#c3d9ea')+'" viewBox="0 0 86 32" fill="currentColor"><path fill-rule="evenodd" d="'+path+'"/></svg>'
}
function preview(id){
 const w=product(id);
 previewId=id;
 for(const row of $('goods').children)row.classList.toggle('chosen',Number(row.dataset.id)===id);
 let lines;
 if(id>=ARMOR){
 lines=[['当前护甲',player.armor,80],['购买后护甲',w.points,80],['增加护甲','+'+Math.max(0,w.points-player.armor)]];
 }else if(id>=BOMB){
 lines=[['作用半径',w.radius+' 米',7],['持续时间',w.duration?w.duration+' 秒':'瞬间'],['当前携带',player.kit[3].types.filter(t=>t===id).length+' 枚']];
 }else{
 const rate=+(1/w.gap).toFixed(2);
 lines=[['单发伤害',w.effect==='spread'?w.damage+' × '+w.beams:w.damage,150,w.damage*(w.beams||1)],
 ['射速',rate+' 次/秒',16,rate],['弹匣',w.cap+' 发',80,w.cap],
 ['换弹时间',w.reload+' 秒'],['开镜倍率',w.magnification+'×']]
 }
 $('preview').innerHTML='<div class="bar"><small>'+(!id?'初始手枪':id<BOMB?'主枪':id<ARMOR?'投掷物':'防具')+'</small><span class="gold">'+(practice?'免费':id?'◈ '+w.cost:'初始配发')+'</span></div>'+
 '<div class="displayItem">'+productIcon(id)+'</div><h3>'+w.name+'</h3>'+skillDetails(w,id)+
 lines.map(([key,value,max,n=parseFloat(value)])=>'<div class="stat"><span>'+key+'</span><i>'+(max?'<em style="width:'+Math.min(100,n/max*100)+'%"></em>':'')+'</i><b>'+value+'</b></div>').join('')
}
function purchase(id){
 if(!player.hp)return;
 if(practice)return takePracticeItem(id);
 if(!id)return;
 const w=product(id),owned=id<BOMB&&player.kit[2]?.id===id;
 if(!owned&&w.cost>coins)return;
 if(net){send('buy',{value:id});return}
 if(id>=ARMOR){
 if(player.armor>=w.points)return;
 player.armor=w.points
 }else if(id>=BOMB){
 if(player.kit[3].ammo>=bombMax)return;
 addThrows(player,id,1)
 }else if(owned)equip(2);
 else replaceGun(player,item(id));
 if(!owned)coins-=w.cost;
 beep(640);notify((id>=BOMB&&id<ARMOR?'已购入 ':'已装备 ')+w.name);shop()
}
function shop(){
 const list=$('goods');
 if(mode!=='shop'){
 department=0;previewId=player.kit[2]?.id??0;
 list.scrollTop=0;show('shop')
 }
 const scroll=list.scrollTop;
 $('wallet').textContent=practice?'靶场专享　·　全部免费':'◈ '+coins+' 金币';
 const primary=player.kit[2],bombs=player.kit[3].ammo;
 $('shopInfo').textContent=practice?[
 '任选枪支，点击免费装备。更换主枪会直接替换上一把。',
 '已携带 '+bombs+' / '+bombMax+' 枚。新道具优先装备，满额时替换末位。按 4 切换种类。',
 '当前护甲 '+player.armor+' 点。任意试用，直接替换现有护甲。'
 ][department]:[
 primary?'购买新主枪将掉落'+weapons[primary.id].name+'。':'悬停查看属性，点击价格购买。主枪购买后自动装备。',
 '已携带 '+bombs+' / '+bombMax+' 枚。按 4 选择，再按 4 切换种类，左键投掷。',
 '当前护甲 '+player.armor+' 点。只能购买护甲值更高的防具。'
 ][department]+(net?' 联机对战仍在进行。':'');
 Array.from($('departments').children).forEach((tab,i)=>{
 tab.setAttribute('aria-pressed',department===i);
 tab.onclick=()=>{department=i;previewId=departments[i][0];list.scrollTop=0;shop()}
 });
 list.replaceChildren();
 for(const id of departments[department]){
 const row=document.createElement('div'),w=product(id),b=document.createElement('button');
 row.dataset.id=id;row.className='item';
 const skill=skillInfo[w.effect];
 const sub=skill?.passive?'被动 · '+skill.name:id>=BOMB&&id<ARMOR?'主动 · '+w.desc:w.desc;
 row.innerHTML=productIcon(id)+'<div><strong>'+w.name+'</strong><small>'+sub+'</small></div>';
 const owned=id<BOMB&&primary?.id===id;
 const limit=practice?practiceLimit(id):!player.hp?'重生后':id===0?'初始':id>=ARMOR?(player.armor>=w.points?'已满足':''):id>=BOMB?(bombs>=bombMax?'已满':''):current===id?'已装备':'';
 b.className='button';b.disabled=!!limit||(!practice&&!owned&&w.cost>coins);
 b.textContent=limit||(practice?'免费':owned?'装备':'◈ '+w.cost);
 b.setAttribute('aria-label',w.name+' '+b.textContent);
 row.onmouseenter=row.onfocusin=row.onclick=()=>preview(id);
 b.onclick=e=>{e.stopPropagation();preview(id);purchase(id)};
 row.append(b);list.append(row)
 }
 list.scrollTop=scroll;preview(previewId)
}
