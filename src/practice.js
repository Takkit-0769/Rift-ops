function configurePractice(on){
 document.body.classList.toggle('inRange',on);
 $('switchRange').hidden=!on;
 $('testHint').hidden=!on||practice.variant!=='skills';
 if(on)$('rangeName').textContent=rangeNames[practice.variant];
 $('pause').querySelector('h2').textContent=on?'练习暂停':'对战暂停';
 $('resume').textContent=on?'继续练习':'继续对战';
 $('pauseScores').textContent=on?'弹着记录 [ ~ ]':'查看战绩 [ ~ ]';
 $('viewScores').firstChild.nodeValue=on?'弹着记录 ':'查看战绩 ';
 const metrics=$('metrics');
 if(on)$('rangeGuide').append(metrics);
 else $('radar').after(metrics);
 $('boardTitle').textContent=on?'弹着记录':'本局战绩';
 $('boardRows').replaceChildren();delete $('boardRows').dataset.state;
 $('shop').querySelector('h2').textContent=on?'靶场装备库':'装备商店';
 $('closeShop').textContent=(on?'返回靶场':'返回对战')+'　[ TAB ]'
}
function practiceLimit(id){
 if(id>=ARMOR)return player.armor===product(id).points?'已装备':'';
 if(id>=BOMB)return '';
 return current===id&&player.kit[slot].ammo===weapons[id].cap?'已装备':''
}
function takePracticeItem(id){
 const w=product(id);
 if(id>=ARMOR)player.armor=w.points;
 else if(id>=BOMB){
 player.kit[3]=pouch([id,...player.kit[3].types.slice(0,bombMax-1)]);
 equip(3,true)
 }else{
 const s=gearSlot(id);
 player.kit[s]=item(id);equip(s,true);
 if(practice.variant==='skills'&&testItems.includes(id)){
 practice.test=testItems.indexOf(id);
 if(w.effect==='heal')player.hp=50
 }
 }
 beep(640);notify('已装备 '+w.name,.75);shop()
}
function returnToPad(){
 resetInput();pitch=0;
 Object.assign(player,{x:0,y:0,z:padZ,vy:0,yaw:0,step:0,motion:0,prone:false,flat:0,duck:0});
 notify('已回到起点',.7)
}
function resetPractice(){
 for(const p of pulses)scene.remove(p.obj);
 pulses=[];clearFires();
 for(const f of fx)if(f.trail)f.t=0;
 const {variant,test}=practice;
 practice=newPractice(variant);practice.test=test;player.kills=player.blur=0;
 clearSkillFx();
 if(variant==='moving')moveTargets(0);
 if(variant==='skills')player.hp=50;
 for(const a of units.slice(1)){
 a.board.marks.length=0;a.board.impacts=0;a.board.dirty=true;
 a.deaths=a.blur=0;respawn(a)
 }
 markTime=0;shoot=false;
 if(!$('scoreBoard').hidden)renderRangeReport();
 notify('练习记录已清空',.85)
}
const accuracy=()=>practice.shots?(practice.hits*100/practice.shots).toFixed(1)+'%':'—';
function practiceSummary(){
 return '命中 '+practice.hits+' / '+practice.shots+'　命中率 '+accuracy()+'　击破 '+player.kills
}
function rangeHud(){
 const a=units[practice.focus+1],b=a.board;
 const key=[practice.shots,practice.hits,player.kills,practice.revision].join('/');
 if(practice.display===key)return;
 practice.display=key;
 $('practiceShots').textContent=practice.shots;
 $('practiceHits').textContent=practice.hits;
 $('practiceRate').textContent=accuracy();
 $('practiceClears').textContent=player.kills;
 $('lastBoard').textContent=a.name+' 靶';
 $('lastBoard').style.color=b.color;
 $('lastImpact').textContent=practice.lastHit===null?'等待命中':practice.lastHit?'最近命中':'本次未命中';
 drawFace($('impactMap').getContext('2d'),b)
}
function renderRangeReport(){
 const list=$('boardRows');
 $('boardInfo').textContent=practiceSummary()+'　·　每靶保留最近 60 个落点，红点为最新命中　·　T 重置';
 if(list.children.length!==3){
 list.replaceChildren();
 for(const a of units.slice(1)){
 const card=document.createElement('section');card.className='rangeCard';
 card.style.setProperty('--accent',a.board.color);
 card.innerHTML='<h3>'+a.name+' 靶 <small></small></h3><canvas width="512" height="512"></canvas><div></div>';
 list.append(card)
 }
 }
 for(const a of units.slice(1)){
 const card=list.children[a.id-1];
 card.querySelector('small').textContent=a.hp+' HP';
 card.querySelector('div').textContent='落点 '+a.board.impacts+'　·　击破 '+a.deaths;
 if(card.key!==practice.revision||card.session!==practice){
 card.session=practice;
 drawFace(card.querySelector('canvas').getContext('2d'),a.board);
 card.key=practice.revision
 }
 }
}
const rangeNames={fixed:'固定靶',moving:'移动靶',skills:'特殊技能测试'};
const testItems=['arc','heal','spread'].map(effect=>weapons.findIndex(w=>w.effect===effect));
let rangeFromPlay=false;
function openRangeSelect(){
 rangeFromPlay=mode==='play';
 if(rangeFromPlay)pause();
 $('rangeIntro').textContent=practice?'切换会重置当前记录和装备。按 Esc 取消。':'个人练习不限时，按 Tab 免费试用所有装备。';
 for(const card of $('rangeOptions').children)card.classList.toggle('current',card.dataset.range===practice?.variant);
 $('rangeSelect').hidden=false
}
function closeRangeSelect(){
 $('rangeSelect').hidden=true;
 if(rangeFromPlay)resume()
}
$('cancelRange').onclick=closeRangeSelect;
for(const card of $('rangeOptions').children)card.onclick=()=>{
 $('rangeSelect').hidden=true;
 start(true,card.dataset.range)
};
function testSkill(index){
 const id=testItems[index];
 practice.test=index;
 resetPractice();returnToPad();
 player.kit[2]=item(id);equip(2,true);
 cooldown=0;noticeTime=0;
 updateTestHint()
}
function updateTestHint(){
 if(practice.variant!=='skills')return;
 const label=skillInfo[weapons[current].effect];
 const msg=label?.condition?label.name+'　·　'+label.condition:'按 V 试用连锁、虹吸和散射';
 if($('testHint').dataset.value===msg)return;
 $('testHint').dataset.value=msg;
 $('testHint').innerHTML='<kbd>V</kbd> 切换技能　 <span>'+msg+'</span>'
}
