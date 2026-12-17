// Native WebSocket client. Only the Flask-served page enables the LAN transport.
const lanEnabled=document.documentElement.dataset.riftLan==='yes';
let socket=null,net=null,myId,myName='',room=null,roomList=[],onlineCount=0,dialog='',toastTimer,reportTimer;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const formatMode=size=>size+'V'+size;
const member=()=>room?.members.find(m=>m.id===myId);
let sessionToken='',connected=false,retryTimer,retrySince=0,retries=0,lastPacket=0,latency=null;
function saveSeat(){
 try{
 if(room&&sessionToken)sessionStorage.setItem('rift.seat',JSON.stringify({id:myId,token:sessionToken,name:myName}));
 else sessionStorage.removeItem('rift.seat')
 }catch{}
}
function alertLan(text){
 clearTimeout(toastTimer);$('lanAlert').textContent=text;$('lanAlert').hidden=false;
 toastTimer=setTimeout(()=>$('lanAlert').hidden=true,2900)
}
function send(type,props={}){
 if(connected&&socket?.readyState===WebSocket.OPEN){
 if(type==='input'&&socket.bufferedAmount>2048)return;
 socket.send(JSON.stringify({type,...props}))
 }
}
function trigger(id,fn){if($(id))$(id).onclick=fn}
function panel(kind,title,body,compact=false){
 dialog=kind;
 $('lan').hidden=false;$('lanCard').classList.toggle('compact',compact);
 $('lanCard').innerHTML=`<div class="eyebrow">RIFT OPS　/　LAN</div><h2>${esc(title)}</h2>${body}`;
 $('lan').scrollTop=0
}
function disconnect(){
 clearTimeout(retryTimer);retrySince=retries=0;connected=false;sessionToken='';latency=null;
 $('reconnecting').hidden=true;saveSeat();
 clearInterval(reportTimer);
 const ws=socket;socket=null;if(ws)ws.close();
 room=null;myId=null;dialog='';roomList=[];endView();
 $('lan').hidden=true;$('lanAlert').hidden=true
}
function signIn(reason=''){
 let saved=myName;
 try{saved=saved||localStorage.getItem('rift.nickname')||''}catch{}
 panel('name',myId?'修改昵称':'联机对战',`
 <p>${esc(reason||'使用同一局域网内的昵称，和同学一起组队。')}</p>
 <form id="loginForm"><label>玩家昵称<input id="nickname" required maxlength="12" autocomplete="off" placeholder="输入 1 至 12 个字符" value="${esc(saved)}"></label>
 <div class="row netActions"><button type="button" class="button backBtn" id="cancelName">返回</button>
 <button class="primary" id="loginBtn">${myId?'保存昵称':'进入大厅'}</button></div></form>`,true);
 trigger('cancelName',()=>myId?showList():disconnect());
 $('nickname').focus();$('nickname').select();
 $('loginForm').onsubmit=e=>{
 e.preventDefault();
 let name=$('nickname').value.trim();
 if(!name)return alertLan('请输入昵称');
 if(myId)return send('hello',{name});
 $('loginBtn').disabled=true;$('loginBtn').textContent='连接中…';
 openSession(name)
 }
}
function reconnect(){
 if(!sessionToken||!myId){disconnect();signIn('连接失败，请确认老师的服务器正在运行。');return}
 resetInput();latency=null;
 if(!retrySince)retrySince=Date.now();
 const left=35-Math.floor((Date.now()-retrySince)/1000);
 if(left<=0){disconnect();signIn('重连超时，请确认网络连接后重新进入。');return}
 $('reconnecting').hidden=false;
 $('reconnecting').textContent='连接中断，正在自动重连 · 第 '+(++retries)+' 次';
 retryTimer=setTimeout(()=>openSession(myName,true),Math.min(2400,300*2**(retries-1))+Math.random()*250)
}
function openSession(name,resuming=false){
 const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/rift');
 socket=ws;connected=false;
 function lost(){
 clearTimeout(timeout);
 if(socket!==ws)return;
 socket=null;connected=false;ws.close();reconnect()
 }
 const timeout=setTimeout(lost,resuming?3500:9000);
 ws.onopen=()=>{
 if(socket===ws)ws.send(JSON.stringify(resuming?{type:'resume',id:myId,token:sessionToken}:{type:'hello',name}))
 };
 ws.onmessage=e=>{
 if(socket!==ws)return;
 lastPacket=performance.now();
 const msg=JSON.parse(e.data);
 if(msg.type==='expired'){
 clearTimeout(timeout);
 if(!room&&!sessionStorageSeat()){
 disconnect();signIn();$('loginBtn').disabled=true;openSession(name);return
 }
 disconnect();signIn('原房间席位已释放，请重新进入大厅。');return
 }
 if(msg.type==='pong'){latency=Math.max(0,Math.round(lastPacket-msg.stamp));return}
 if(msg.type==='welcome'){
 clearTimeout(timeout);connected=true;sessionToken=msg.token;retrySince=retries=0;
 $('reconnecting').hidden=true;
 send('ping',{stamp:performance.now()});
 if(msg.resumed)alertLan('连接已恢复')
 }
 if(msg.type==='error')clearTimeout(timeout);
 handlePacket(msg)
 };
 ws.onclose=lost
}
setInterval(()=>{
 if(!connected)return;
 const now=performance.now();
 if(now-lastPacket>9000){
 const stale=socket;socket=null;connected=false;stale.close();reconnect()
 }else send('ping',{stamp:now})
},2500);
function sessionStorageSeat(){
 try{return JSON.parse(sessionStorage.getItem('rift.seat'))}catch{return null}
}
function restoreSeat(){
 if(!lanEnabled||performance.getEntriesByType('navigation')[0]?.type!=='reload')return;
 const seat=sessionStorageSeat();
 if(seat?.token&&seat.id){
 myId=seat.id;myName=seat.name;sessionToken=seat.token;
 panel('restore','正在返回房间','<p>正在重新连接老师的服务器…</p><button class="button wide" id="cancelRestore">返回主界面</button>',true);
 trigger('cancelRestore',disconnect);reconnect()
 }
}
trigger('online',()=>{
 beep();
 if(lanEnabled)return signIn();
 panel('offline','需要局域网服务器',`<p>请在老师电脑上双击“启动游戏服务器.bat”，再使用同一网络内的电脑打开窗口中显示的学生访问地址。</p>
 <p>当前是独立网页版，可以直接体验单机对战。</p><button id="staticBack" class="primary wide">返回主界面</button>`,true);
 trigger('staticBack',disconnect)
});
function showList(){
 panel('list','联机大厅',`<div class="bar" style="margin-top:12px">
 <span><strong class="playerName">${esc(myName)}</strong>　<span id="population"></span></span>
 <div class="row"><button id="rename" class="button">修改昵称</button><button class="button" id="goHome">返回主界面</button></div></div>
 <div id="roomList"></div><div class="row netActions">
 <button id="refresh" class="button backBtn">刷新列表</button>
 <button id="quick" class="button">快速加入</button><button class="primary" id="create">创建房间 ${icon('next')}</button></div>`);
 trigger('goHome',disconnect);trigger('rename',()=>signIn());
 trigger('refresh',()=>send('list'));trigger('quick',()=>send('quick'));trigger('create',()=>settingsForm(false));
 drawList()
}
function drawList(){
 $('population').textContent=onlineCount+' 人在线　·　'+roomList.length+' 个房间';
 const states={count:'倒计时',play:'对战中',result:'结算中'};
 $('roomList').innerHTML=roomList.map(r=>`<article class="roomEntry"><div><strong>${esc(r.title)}</strong>
 <small>#${r.code}　${r.locked?'密码房':'公开房'}</small></div>
 <div>${mapNames[r.map]}<small>${formatMode(r.size)}　·　${r.minutes} 分钟</small></div>
 <div><b>真人 ${r.count}/${2*r.size}</b><small>${r.difficulty==null?'仅限真人':levels[r.difficulty]+'电脑 × '+r.botCount}</small></div><button class="button join" data-room="${r.code}" ${r.phase!=='wait'||r.count===2*r.size?'disabled':''}>
 ${states[r.phase]||(r.count===r.size*2?'已满':'加入房间')}</button></article>`).join('')||
 '<div class="empty"><h3>还没有房间</h3><p>创建一个房间，邀请同学加入。</p></div>';
 document.querySelectorAll('.join').forEach(b=>b.onclick=()=>{
 const r=roomList.find(r=>r.code===b.dataset.room);
 if(!r.locked)return send('join',{code:r.code});
 panel('password','加入房间',`<p>#${r.code}　${esc(r.title)}</p><form id="joinForm"><label>房间密码<input required type="password" maxlength="24" id="enterPass" autocomplete="off"></label>
 <div class="row netActions"><button type="button" class="button" id="cancelPass">返回</button><button class="primary">加入</button></div></form>`,true);
 $('enterPass').focus();trigger('cancelPass',showList);
 $('joinForm').onsubmit=e=>{e.preventDefault();send('join',{code:r.code,password:$('enterPass').value})}
 })
}
function settingsForm(editing){
 settingsSent=false;
 let selected=editing?room.map:stage;
 panel('settings',editing?'房间设置':'创建房间',`<form id="roomForm" style="margin-top:20px">
 ${editing?'<span class="sub">变更设置后，所有成员需要重新准备。</span>':`<div class="netCols"><label>房间名称<input id="titleInput" required maxlength="22" value="${esc(myName)}的房间"></label>
 <label>房间密码（可选）<input id="createPass" type="password" autocomplete="new-password" maxlength="24" placeholder="留空创建公开房"></label></div>`}
 <div class="netCols roomOpts"><label>对战模式<select id="netSize"><option value="3">3V3　·　6 人</option><option value="5">5V5　·　10 人</option></select></label>
 <label>对战时间<select id="netMinutes">${[3,5,10].map(n=>'<option value="'+n+'">'+n+' 分钟</option>').join('')}</select></label>
 <label>电脑补位<select id="netBots"><option value="-1">关闭 · 仅真人</option>${levels.map((name,i)=>`<option value="${i}">${name} · 补满空位</option>`).join('')}</select></label></div>
 <div><div class="label">选择地图 <span class="en">MAP SELECT</span></div><div class="choices" id="netMaps"></div></div>
 <div class="row netActions"><button id="cancelSettings" type="button" class="button backBtn">取消</button><button id="confirmRoom" class="primary">${editing?'保存设置':'确认创建'}</button></div></form>`);
 if(editing){$('netSize').value=room.size;$('netMinutes').value=room.minutes;$('netBots').value=room.difficulty??-1}
 Array.from($('maps').children).forEach((map,i)=>{
 const b=map.cloneNode(true);b.type='button';b.onclick=()=>{selected=i;choose('netMaps',i);beep()};
 $('netMaps').append(b)
 });
 choose('netMaps',selected);
 trigger('cancelSettings',editing?showRoom:showList);
 $('roomForm').onsubmit=e=>{
 e.preventDefault();let config={size:+$('netSize').value,map:selected,minutes:+$('netMinutes').value};
 config.difficulty=+$('netBots').value<0?null:+$('netBots').value;
 if(!editing)Object.assign(config,{title:$('titleInput').value,password:$('createPass').value});
 settingsSent=editing;
 send(editing?'edit':'create',config)
 }
}
function showRoom(){
 const r=room,me=member(),host=r.host===myId,missing=r.size*2-r.members.length;
 const ready=r.members.filter(m=>!m.bot&&m.ready).length,playing=!missing&&ready===r.count;
 const slots=t=>{
 const members=r.members.filter(m=>m.team===t);
 return `<section class="sidePanel ${t?'red':''}"><h3>${t?'红':'蓝'}队　${members.length} / ${r.size}</h3>${Array.from({length:r.size},(_,i)=>{
 const p=members[i];
 if(p?.bot)return `<div class="seat botSeat"><strong>${esc(p.name.slice(3))}</strong><small>电脑 · ${levels[r.difficulty]}</small></div>`;
 return p?`<div class="seat"><strong class="${p.id===myId?'keyColor':''}">${esc(p.name)}${p.id===myId?'（你）':''}</strong>
 <small class="${p.id===r.host?'role':p.ready?'ready':''}">${p.offline?'重连中':p.id===r.host?'房主':p.ready?'✓ 已准备':'未准备'}</small></div>`:'<div class="seat"><small>＋　等待加入</small></div>'
 }).join('')}</section>`
 };
 panel('room',r.title,`<div class="mapStrip"><div class="map" style="--y:${[.5,50,99.5][r.map]}%"></div>
 <div style="flex:1"><b class="keyColor">房间 #${r.code}</b>　${r.locked?'密码房':'公开房'}
 <span class="sub">${mapNames[r.map]}　·　${formatMode(r.size)}　·　${r.minutes} 分钟</span></div>
 ${host?'<button id="settings" class="button">房间设置</button>':''}</div>
 <div class="botBar"><div><b>电脑补位</b>　${r.count} 名真人 · ${r.botCount} 名电脑
 <span class="sub">${r.difficulty==null?(host?'选择难度即可补满空位':'房主暂未开启电脑补位'):'开局前真人加入，电脑自动让位'}</span></div>
 ${host?`<div class="botOptions" role="group" aria-label="电脑补位难度">${['关闭',...levels].map((name,i)=>
 `<button data-bots="${i-1}" aria-pressed="${(r.difficulty??-1)===i-1}">${name}</button>`).join('')}</div>`:
 `<b class="keyColor">${levels[r.difficulty]||'关闭'}</b>`}</div>
 <div class="netCols">${slots(0)}${slots(1)}</div>
 <p class="timerHint">${playing?(host?'全员已准备，可以开始对战':'全员已准备，等待房主开始对战'):missing?'还差 '+missing+' 人，邀请同学加入或由房主开启电脑补位':'真人已准备 '+ready+' / '+r.count+'，等待全员准备'}</p>
 <div class="row netActions"><button class="button backBtn" id="leave">退出房间</button>
 ${host?'<button class="button" id="shuffle">重新分队</button>':''}
 <button class="button" id="switchTeam" ${r.members.filter(m=>!m.bot&&m.team!==me.team).length>=r.size?'disabled':''}>切换阵营</button>
 ${host?`<button id="begin" class="primary" ${playing?'':'disabled'}>开始对战</button>`:`<button class="primary" id="ready">${me.ready?'取消准备':'准备'}</button>`}</div>`);
 trigger('leave',()=>send('leave'));trigger('switchTeam',()=>send('team'));trigger('ready',()=>send('ready'));
 document.querySelectorAll('[data-bots]').forEach(b=>b.onclick=()=>{
 const level=+b.dataset.bots;
 send('bots',{difficulty:level<0?null:level})
 });
 trigger('begin',()=>send('begin'));trigger('shuffle',()=>send('shuffle'));trigger('settings',()=>settingsForm(true))
}
function showReport(result){
 const r=room,rows=result.rows;
 const winner=leadingTeam(result.score);
 const mvp=selectMvp(rows,winner);
 const award=mvp?`　　 <strong class="gold">MVP　${esc(mvp.name)}　${mvp.kills} 击杀</strong>`:'';
 const sides=[0,1].map(t=>`<section class="sidePanel ${t?'red':''}"><h3>${t?'红队':'蓝队'}　${result.score[t]} 分</h3>
 <div class="seat"><small>昵称</small><small>击杀 / 死亡</small></div>
 ${rows.filter(p=>p.team===t).map(p=>`<div class="seat"><strong class="${p.id===myId?'keyColor':''}">${esc(p.name)}${p===mvp?'&nbsp;<span role="img" aria-label="MVP" title="MVP">👑</span>':''}${p.online?'':' · 离线'}</strong><b>${p.kills} / ${p.deaths}</b></div>`).join('')}</section>`).join('');
 const outcome=winner===null?'双方平局':winner===0?'蓝队胜利':'红队胜利';
 panel('report',outcome,`<p>${mapNames[r.map]}　·　${formatMode(r.size)}${award}</p>
 <div class="netCols">${sides}</div><div class="row netActions"><button class="button backBtn" id="exitReport">退出房间</button><small id="reportTime"></small><button id="newRound" class="primary" ${myId===r.host?'':'hidden'}>返回房间</button></div>`);
 trigger('exitReport',()=>send('leave'));trigger('newRound',()=>send('return'));
 let end=Date.now()+15000;
 const update=()=>{if($('reportTime'))$('reportTime').textContent=Math.max(0,Math.ceil((end-Date.now())/1000))+' 秒后返回原房间'};
 update();clearInterval(reportTimer);reportTimer=setInterval(update,500)
}
function handlePacket(m){
 switch(m.type){
 case 'welcome':
 myId=m.id;myName=m.name;try{localStorage.setItem('rift.nickname',myName)}catch{}
 if(m.resumed&&m.inRoom){settingsSent=true;break}
 if(room){room=null;saveSeat();endView()}
 showList();break;
 case 'list':
 onlineCount=m.online;roomList=m.rooms;
 if(room){room=null;saveSeat();endView();showList()}
 else if(dialog==='list')drawList();
 break;
 case 'error':
 settingsSent=false;
 if(dialog==='name'&&!myId){const ws=socket;socket=null;ws.close();$('loginBtn').disabled=false;$('loginBtn').textContent='进入大厅'}
 alertLan(m.text);break;
 case 'room':
 room=m;saveSeat();
 if(m.phase==='wait'){
 if(net||dialog==='report')endView();
 if(dialog!=='settings'||$('titleInput')||myId!==m.host||settingsSent)showRoom()
 }else if((m.phase==='count'||m.phase==='play')&&!net)beginView();
 else if(m.phase==='result'&&$('newRound'))$('newRound').hidden=myId!==m.host;
 break;
 case 'count':
 if(net&&!net.started){
 if(net.count!==m.seconds){net.count=m.seconds;beep(420,.095)}
 updateBriefing(m.remaining)
 }
 break;
 case 'snapshot':if(net)applyFrame(m);break;
 case 'depart':if(net)alertLan((net.people.get(m.id)?.name||'队员')+' 已离开对局');break;
 case 'report':endView();showReport(m);beep(640,.45);break
 }
}
let settingsSent=false;
document.addEventListener('keydown',e=>{
 if(e.code!=='Escape'||$('lan').hidden)return;
 if(dialog==='password'||(dialog==='settings'&&!room))showList();
 else if(dialog==='settings')showRoom();
 else if(dialog==='name'&&myId)showList();
 else if(['offline','name','list'].includes(dialog))disconnect()
});


function beginView(){
 dialog='';$('lan').hidden=true;
 net={started:false,people:new Map(),orbs:new Map(),oldStage:stage,stamp:0,lastSent:0};
 stage=room.map;
 try{
 setupWorld();
 const me=member(),roster=[me,...room.members.filter(u=>u.id!==myId)];
 $('tags').replaceChildren();
 units=roster.map((u,i)=>{
 const [x,z]=u.start;
 const a=unit(x,z,u.team,u.name,i?u.id:0);
 a.uid=u.id;
 if(i){
 const tag=document.createElement('div');tag.className='tag';tag.style.color=colors[a.team];
 tag.textContent=u.name;tag.append(document.createElement('i'));$('tags').append(tag);a.tag=tag
 }
 net.people.set(u.id,a);return a
 });
 player=units[0];score=[0,0];feed=[];timeLeft=room.minutes*60;
 slot=returnSlot=1;bombReady=throwTime=0;pulses=[];drops=[];
 coins=elapsed=pitch=zoom=swapTime=reloadTime=cooldown=recoil=hurt=markTime=noticeTime=lastHUD=current=0;
 weaponModel(0);
 $('pause').querySelector('h2').textContent='对战菜单';
 $('pause').querySelector('.eyebrow').textContent='LIVE MATCH';
 $('pause').querySelector('.back').textContent='退出房间';
 show('play');lastFrame=performance.now();
 updateHud();drawWorld(0);tags();
 if(room.phase==='count')startBriefing()
 }catch(e){console.error(e);send('leave');alertLan('当前设备无法启动 3D 场景，请检查浏览器图形加速。')}
}
function endView(){
 clearInterval(reportTimer);
 if(net){stage=net.oldStage;net=null}
 $('pause').querySelector('h2').textContent='对战暂停';
 $('pause').querySelector('.eyebrow').textContent='PAUSED';
 $('pause').querySelector('.back').textContent='返回大厅';
 $('capture').hidden=$('briefing').hidden=true;
 show('lobby')
}
function pushInput(type='input'){
 if(!net?.started)return;
 let mask=0;
 if(mode==='play'&&player.hp){
 for(const [key,bit] of [['KeyW',1],['KeyS',2],['KeyA',4],['KeyD',8],['ShiftLeft',16],['ShiftRight',16]])if(held.has(key))mask|=bit;
 if(shoot&&slot!==3)mask|=32;
 if(aim)mask|=64
 }
 const now=performance.now();
 if(type==='input'&&mask===net.mask&&player.yaw===net.yaw&&pitch===net.pitch&&now-net.lastSent<200)return;
 net.mask=mask;net.yaw=player.yaw;net.pitch=pitch;
 send(type,{mask,yaw:player.yaw%(2*Math.PI),pitch});
 net.lastSent=performance.now()
}
function netKey(code,hotkey){
 const order=[1,0,2,3].filter(s=>player.kit[s]&&(s!==3||player.kit[s].ammo));
 const next=hotkey?Number(hotkey[1])-1:code==='KeyQ'?order[(order.indexOf(slot)+1)%order.length]:null;
 if(next!==null){
 if(!player.kit[next])return notify(emptySlot(next));
 if(next===3&&!player.kit[3].ammo)return notify('炸弹已用完　·　Tab 打开商店');
 shoot=aim=false;pushInput();send('slot',{value:next})
 }else if(code==='Space')send('jump');
 else pushInput()
}
function syncItems(m){
 const live=new Set();
 const existing=new Map(drops.map(d=>[d.key,d]));
 for(const [key,ownerId,g,x,y,z,ttl] of m.drops){
 live.add(key);
 const prev=existing.get(key),expires=elapsed+ttl;
 if(prev){prev.gear.ammo=g[1];prev.expires=expires;continue}
 const owner=net.people.get(ownerId)||{name:'离线玩家'};
 drops.push({key,owner,gear:{id:g[0],ammo:g[1]},x,y,z,expires,model:dropModel(g[0],x,y,z)})
 }
 drops=drops.filter(d=>{if(live.has(d.key))return true;scene.remove(d.model);return false});
 live.clear();
 for(const [key,x,y,z,ttl] of m.fires){
 live.add(key);
 if(!fireZones.has(key))addFire(key,new V(x,y,z),ttl)
 }
 for(const key of fireZones.keys())if(!live.has(key))removeFire(key);
 live.clear();
 for(const [key,x,y,z,kind] of m.orbs){
 live.add(key);
 if(!net.orbs.has(key))net.orbs.set(key,pulseOrb(kind));
 const orb=net.orbs.get(key);orb.position.set(x,y,z);orb.rotation.set(elapsed*6,elapsed*7,0)
 }
 for(const [id,obj] of net.orbs)if(!live.has(id)){scene.remove(obj);net.orbs.delete(id)}
}
function netEvent([kind,id,b,c,d,value]){
 if(kind==='wave'){pulseWave(new V(...id),b);burst(.29);beep(145,.55,.19,'sine',32);return}
 const a=net.people.get(id);
 if(!a)return;
 if(kind==='skill'){
 const from=net.people.get(c),to=net.people.get(d);
 if(from&&to)showAbility(b,a,from,to,value)
 }else if(kind==='throw'){
 if(a===player){throwTime=.34;beep(360,.23,.07,'triangle',1100)}
 }else if(kind==='shot'){
 const local=a===player,origin=toVec(a);
 if(local){
 recoil=1;origin.add(new V(.2*(1-zoom),-.16,-.68).applyEuler(new T.Euler(pitch,a.yaw,0,'YXZ')))
 }else origin.y-=.34;
 burst(local?.26:.09/(1+distance(a,player)*.12),b===1);
 if(b!==1){
 const ends=c.map(v=>new V(...v));
 for(const end of ends)trace(origin,end,effectColors[weapons[b].effect]||colors[a.team]);
 if(local&&weapons[b].effect)showShotEffect(weapons[b],ends[0])
 }
 }else if(kind==='hit'){
 const victim=net.people.get(b);
 if(!victim)return;
 if(victim===player){
 hurt=.55;incoming=Math.atan2(a.x-player.x,player.z-a.z);
 if(!c){aim=shoot=false;beep(211,.45,.06,'triangle',55)}
 }
 if(a===player){
 markTime=.18;$('marker').style.color=c?'white':'#c1fa39';beep(c?740:1080,c?.08:.26,.08);
 if(!c)notify('击败 '+victim.name+'　+300 金币')
 }
 if(!c){feed.unshift({a,b:victim,t:elapsed});feed.length=Math.min(4,feed.length)}
 }
}
// Server time controls ammo and firing. Only the view interpolates between updates.
function syncReload(remaining,reset,now=performance.now()){
 if(reset||!remaining||!reloadTime||remaining>reloadTime+.08||mode!=='play'){
 net.reloadVisual=remaining;
 net.reloadFrame=now
 }
 net.reloadEnd=now+remaining*1000;
 reloadTime=remaining
}
function applyFrame(m){
 const first=!net.started;
 const oldArmor=player.armor,oldCoins=coins,oldSlot=slot,oldBombs=player.kit[3].ammo,oldHp=player.hp;
 const oldPrimary=player.kit[2]?.id;
 timeLeft=m.left;elapsed=room.minutes*60-m.left;score=m.score;
 for(const [uid,x,y,z,yaw,duck,hp,kills,deaths,dead,s,wid,credits,kit,reload,safe,wait,live,dispersion,prone,flat,armor,blur] of m.players){
 const a=net.people.get(uid);
 if(!a)continue;
 const spawn=first||(!a.hp&&hp);
 if(spawn||mode!=='play'||distance(a,{x,z})>3)Object.assign(a,{x,y,z});
 if(spawn||a!==player)a.yaw=yaw;
 a.dest={x,y,z};
 Object.assign(a,{hp:live?hp:0,duck,kills,deaths,dead,safe,dispersion,live,prone,flat,armor,blur});
 a.kit=kit.map(g=>g?{id:g[0],ammo:g[0]===1?Infinity:g[1],types:g[2]}:null);
 if(a===player){
 if(spawn&&!first){pitch=0;notify('重生保护',1.5)}
 if(!hp){aim=shoot=false;throwTime=0}
 coins=credits;bombReady=elapsed+wait;
 syncReload(reload,spawn||!hp||slot!==s||current!==wid);
 if(slot!==s||current!==wid){
 slot=s;current=wid;aim=shoot=false;swapTime=.16;recoil=0;weaponModel(wid);beep(280,.08);
 if(hp)notify(slot===3?weapons[wid].name+'　·　4 切换种类　左键投掷':weapons[wid].name,.86)
 }
 }else if(a.shown!==wid){
 a.shown=wid;
 const primary=a.kit[2];if(s!==2)a.kit[2]=null;
 setBotWeapon(a);a.kit[2]=primary
 }
 }
 syncItems(m);
 for(const e of m.events)netEvent(e);
 if(first){
 net.started=true;if(mode==='loading')show('play');
 if(mode==='play')$('capture').hidden=!!document.pointerLockElement;
 notify('你在'+(player.team?'红队':'蓝队')+'　·　'+formatMode(room.size),2);
 beep(820,.2)
 }
 if(mode==='shop'&&(oldArmor!==player.armor||oldCoins!==coins||oldSlot!==slot||oldBombs!==player.kit[3].ammo||oldPrimary!==player.kit[2]?.id||!!oldHp!==!!player.hp))shop()
}
function renderNet(dt,now){
 if(!net.started)return;
 if(now-net.lastSent>=32)pushInput();
 const ratio=1-Math.exp(-dt*32);
 for(const a of units){
 if(!a.dest)continue;
 const dist=distance(a,a.dest);
 a.x+=(a.dest.x-a.x)*ratio;a.z+=(a.dest.z-a.z)*ratio;a.y+=(a.dest.y-a.y)*ratio;
 if(dist>.012)a.step+=dist*ratio*2.18;else a.step=0
 }
 swapTime=Math.max(0,swapTime-dt);recoil=Math.max(0,recoil-dt*(current===1?3:6.6));
 throwTime=Math.max(0,throwTime-dt);hurt=Math.max(0,hurt-dt*1.6);markTime-=dt;noticeTime-=dt;
 drawWorld(dt);tags();
 if(now-lastHUD>36){lastHUD=now;updateHud()}
}
trigger('capture',()=>{$('capture').hidden=true;lock()});
restoreSeat();

