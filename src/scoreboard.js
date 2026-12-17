// Keep the live board independent of the pause and end-of-round screens.
let boardTimer;
function closeBoard(){
 clearInterval(boardTimer);
 $('scoreBoard').hidden=true;
 $('viewScores').setAttribute('aria-expanded','false')
}
function toggleBoard(){
 if(!$('scoreBoard').hidden)return closeBoard();
 if(!['play','pause'].includes(mode)||net&&!net.started)return;
 if(practice)resetInput();
 $('scoreBoard').hidden=false;
 $('viewScores').setAttribute('aria-expanded','true');
 renderBoard();
 boardTimer=setInterval(renderBoard,250)
}
// Compare only members of the leading or winning team. Exact ties keep roster order.
function leadingTeam(points){
 return points[0]===points[1]?null:points[0]>points[1]?0:1
}
function compareStats(a,b){
 return b.kills-a.kills||a.deaths-b.deaths
}
function selectMvp(rows,team){
 if(team==null)return null;
 let best=null;
 for(const p of rows){
 if(p.team!==team||p.drone||p.camera)continue;
 if(!best||compareStats(p,best)<0)best=p
 }
 return best
}
function showSoloMvp(team,side){
 const mvp=selectMvp(units,team),card=$('soloMvp');
 card.hidden=!mvp;
 if(!mvp)return;
 card.querySelector('strong').textContent=mvp.name;
 card.querySelector('small').textContent=side+'　·　'+mvp.kills+' 击杀 / '+mvp.deaths+' 阵亡'
}
function renderBoard(){
 if(practice)return renderRangeReport();
 const roster=net?room.members:[];
 const order=a=>net?roster.findIndex(m=>m.id===a.uid):a.id;
 const ranked=units.slice().sort((a,b)=>compareStats(a,b)||order(a)-order(b));
 const leader=selectMvp(ranked,leadingTeam(score));
 $('boardInfo').textContent=mapNames[stage]+'　·　'+formatMode(net?room.size:3)+'　·　'+clockText(timeLeft);
 const renderSide=team=>{
 const rows=ranked.filter(a=>a.team===team).map(a=>{
 const member=net&&roster.find(m=>m.id===a.uid);
 const isBot=net?member?.bot:a!==player;
 const offline=net&&(member?.offline||a.live===false);
 const label=offline?'离线':a===player?(net?'你':''):isBot?'电脑':'';
 const crown=a===leader&&a.kills>0?'<span title="当前 MVP" aria-label="当前 MVP">👑</span>':'';
 const name=isBot?a.name.replace(/^电脑·/,''):a.name;
 return '<div class="statRow'+(a===player?' mine':'')+'"><span><strong>'+esc(name)+'</strong>'+crown+
 (label?'<small>'+label+'</small>':'')+'</span><b>'+a.kills+'</b><b>'+a.deaths+'</b></div>'
 }).join('');
 return '<section class="sidePanel'+(team?' red':'')+'"><h3><span>'+(team?'红队':'蓝队')+'</span><b>'+score[team]+' 分</b></h3>'+
 '<div class="statRow statHead"><span>玩家</span><span>击杀</span><span>死亡</span></div>'+rows+'</section>'
 };
 const body=renderSide(0)+renderSide(1);
 if($('boardRows').dataset.state!==body){
 $('boardRows').innerHTML=body;$('boardRows').dataset.state=body
 }
}
$('viewScores').onclick=$('pauseScores').onclick=toggleBoard;
$('closeScores').onclick=closeBoard;
$('scoreBoard').onclick=e=>{if(e.target===$('scoreBoard'))closeBoard()};
