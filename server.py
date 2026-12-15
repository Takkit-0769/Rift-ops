"""Rift Ops classroom LAN service. Run with Python 3.11+."""
import argparse
import hashlib
import hmac
import ipaddress
import itertools
import json
import logging
import math
from pathlib import Path
from collections import deque
import random
import re
import secrets
import socket
import sys
import threading
import time
import webbrowser
from dataclasses import dataclass

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE / 'lan_lib.zip'))
from flask import Flask, request, Response
from flask_sock import Sock
from simple_websocket import ConnectionClosed
from werkzeug.serving import make_server
from arena import Match, RULES

app = Flask(__name__, static_folder=None)
app.config['SOCK_SERVER_OPTIONS'] = {'max_message_size': 2048, 'ping_interval': 8}
sock = Sock(app)
page = (BASE/'index.html').read_bytes().replace(b'data-rift-lan="no"', b'data-rift-lan="yes"',1)
lock = threading.RLock()
users, rooms = {}, {}
uid_counter = itertools.count(1)
salt = secrets.token_bytes(32)
REJOIN_SECONDS = 35
page_tag = hashlib.sha256(page).hexdigest()


def pack(**data):
    return json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False)


def status(message):
    print(time.strftime('[%H:%M:%S]'),message,flush=True)


def check(ok, message='请求无效'):
    if not ok:
        raise ValueError(message)


def label(value, limit):
    check(isinstance(value,str))
    value = value.strip()
    check(1<=len(value)<=limit and value.isprintable() and not re.search('[<>&]',value),
          f'请填写 1 至 {limit} 个字符，不能包含 < > &')
    return value


def password(value):
    check(isinstance(value,str) and len(value)<=24 and (not value or value.isprintable()),'密码最多 24 个字符')
    return hmac.digest(salt, value.encode(), hashlib.sha256) if value else b''


class User:
    def __init__(self, ws):
        self.uid = next(uid_counter)
        self.ws = ws
        self.name = ''
        self.team = 0
        self.ready = False
        self.room = None
        self.token = secrets.token_urlsafe(32)
        self.until = 0
        self.outgoing = deque()
        self.pending = threading.Condition()
        self.closed = False
        self.credit = 90
        self.refill = time.monotonic()

    def stop(self):
        with self.pending:
            self.closed = True
            self.pending.notify()

    def send(self, text, replaceable=None):
        # Only merge adjacent state updates. Preserve order across room transitions.
        with self.pending:
            if self.closed:
                return
            if replaceable and self.outgoing and self.outgoing[-1][0]==replaceable:
                self.outgoing.pop()
            if len(self.outgoing)>=80:
                logging.warning('玩家 %s 发送拥堵，等待重连',self.uid)
                self.closed = True
            else:
                self.outgoing.append((replaceable,text))
            self.pending.notify()

    def writer(self):
        try:
            while True:
                with self.pending:
                    self.pending.wait_for(lambda: self.closed or self.outgoing)
                    if self.closed:
                        break
                    _,message = self.outgoing.popleft()
                self.ws.send(message)
        except (OSError,ConnectionClosed):
            pass
        finally:
            self.closed = True
            try:
                self.ws.close()
            except (OSError,ConnectionClosed):
                pass


def lobby(only=None):
    msg = pack(type='list',online=sum(not u.closed for u in users.values()),rooms=[r.brief() for r in rooms.values()])
    for user in [only] if only else users.values():
        if not user.room:
            user.send(msg,'list')


def settings(m):
    vals = (m.get('size'),m.get('map'),m.get('minutes'))
    check(all(type(n) is int for n in vals) and vals[0] in (3,5) and vals[1] in range(3)
          and vals[2] in (3,5,10),'请选择有效的房间配置')
    return vals


def bot_level(value):
    check(value is None or (type(value) is int and value in (0,1,2)), '请选择有效的电脑难度')
    return value


@dataclass(frozen=True)
class Computer:
    uid: int
    name: str
    team: int
    difficulty: int
    ready: bool = True


BOT_NAMES = ('流星','夜鹰','闪电','风暴','北辰','赤焰','猎影','蝰蛇','极光','飞羽')


class Room:
    def __init__(self, u, m):
        self.size,self.stage,self.minutes = settings(m)
        self.difficulty = bot_level(m.get('difficulty'))
        self.bots = []
        self.title = label(m.get('title'),22)
        self.password = password(m.get('password',''))
        check(len(rooms)<200,'当前房间过多')
        self.code = str(random.randint(1000,9999))
        while self.code in rooms:
            self.code = str(random.randint(1000,9999))
        self.host = u
        self.members = []
        self.phase = 'wait'
        self.end = 0
        self.match = None
        rooms[self.code] = self
        self.join(u)

    def brief(self):
        return dict(code=self.code,title=self.title,size=self.size,map=self.stage,minutes=self.minutes,
                    count=len(self.members),botCount=len(self.bots),difficulty=self.difficulty,
                    locked=bool(self.password),phase=self.phase)

    def fill_vacancies(self):
        # Only humans own connections, room capacity and host privileges.
        self.bots = []
        if self.difficulty is None:
            return
        for team in (0,1):
            vacancies = self.size-sum(p.team==team for p in self.members)
            for i in range(vacancies):
                index = team*5+i
                self.bots.append(Computer(-1-index,'电脑·'+BOT_NAMES[index],team,self.difficulty))

    def join(self, u):
        check(self.phase=='wait' and len(self.members)<2*self.size,'房间已满或已开局')
        u.team = int(sum(p.team==0 for p in self.members)>len(self.members)/2)
        u.ready,u.room = (u==self.host),self
        self.members.append(u)
        self.publish()

    def broadcast(self, **data):
        text = pack(**data)
        replaceable = data['type'] if data['type'] in ('snapshot','count') else None
        for p in self.members:
            p.send(text,replaceable)

    def publish(self):
        starts = {}
        if self.phase=='wait':
            self.fill_vacancies()
        if self.phase in ('count','play'):
            starts = {p.uid:[p.x,p.z] for p in self.match.players.values()}
        self.broadcast(type='room',**self.brief(),host=self.host.uid,
            members=[dict(id=p.uid,name=p.name,team=p.team,ready=p.ready and not getattr(p,'closed',False),
                          offline=getattr(p,'closed',False),bot=isinstance(p,Computer),
                          start=starts.get(p.uid)) for p in self.members+self.bots])
        lobby()

    def reset_ready(self):
        for p in self.members:
            p.ready = p==self.host

    def reset(self):
        self.phase,self.match,self.end = 'wait',None,0
        self.reset_ready()
        self.publish()

    def leave(self, u):
        u.room = None
        self.members.remove(u)
        if not self.members:
            del rooms[self.code]
            lobby()
            return
        if u==self.host:
            self.host = next((p for p in self.members if not p.closed),self.members[0])
            self.host.ready = True
        if self.phase=='count':
            self.reset()
            return
        if self.phase=='play':
            self.match.players[u.uid].live = False
            self.broadcast(type='depart',id=u.uid)
            if len({p.team for p in self.members+self.bots})<2:
                self.finish(time.monotonic())
                return
        self.publish()

    def command(self,u,m):
        cmd = m['type']
        if cmd=='leave':
            self.leave(u)
            return
        actions = ('input','jump','prone','click','reload','buy','pickup','drop','slot')
        if self.phase=='play' and cmd in actions:
            p = self.match.players[u.uid]
            if cmd in ('input','click'):
                yaw,pitch,mask = m.get('yaw'),m.get('pitch'),m.get('mask')
                check(all(type(x) in (float,int) and abs(x)<1e6 for x in (yaw,pitch)))
                check(type(mask) is int and 0<=mask<128)
                p.yaw,p.pitch,p.mask,p.last_input = yaw, max(-1.4,min(1.4,pitch)),mask,self.match.t
            self.match.action(p,cmd,m.get('value'))
            return
        if cmd in actions:
            return
        if cmd=='return' and self.phase=='result':
            check(u==self.host,'房主可以提前结束结算')
            self.reset()
            return
        check(self.phase=='wait','对局进行中')
        if cmd=='team':
            check(sum(a.team!=u.team for a in self.members)<self.size,'对方阵营已满')
            u.team = 1-u.team
            u.ready = u==self.host
        elif cmd=='ready':
            check(u!=self.host,'房主默认准备')
            u.ready = not u.ready
        else:
            check(u==self.host,'仅房主可以操作')
            if cmd=='bots':
                self.difficulty = bot_level(m.get('difficulty'))
            elif cmd in ('edit','shuffle'):
                if cmd=='edit':
                    size,stage,minutes = settings(m)
                    check(len(self.members)<=size*2,'当前人数超过新模式上限')
                    self.difficulty = bot_level(m.get('difficulty',self.difficulty))
                    self.size,self.stage,self.minutes = size,stage,minutes
                if cmd=='shuffle' or max(sum(p.team==t for p in self.members) for t in (0,1))>self.size:
                    for i,p in enumerate(random.sample(self.members,len(self.members))):
                        p.team = i%2
                self.reset_ready()
            elif cmd=='begin':
                roster = self.members+self.bots
                check(len(roster)==self.size*2 and all(p.ready and not p.closed for p in self.members),'请补满空位，并等待所有真人准备')
                self.match = Match(roster,self.stage,self.minutes*60)
                self.phase='count'
                self.end=time.monotonic()+RULES['loadingSeconds']
                self.next_frame=0
            else:
                raise ValueError('未知操作')
        self.publish()

    def finish(self, now):
        self.phase,self.end='result',now+15
        self.publish()
        self.broadcast(type='report',**self.match.results())

    def tick(self,now):
        if self.phase=='result':
            if now>=self.end:
                self.reset()
            return
        if self.phase=='count':
            if now<self.end:
                if now>=self.next_frame:
                    self.broadcast(type='count',seconds=math.ceil(self.end-now),remaining=round(self.end-now,3))
                    self.next_frame=now+.1
                return
            self.phase='play'
            self.last_step=self.end
            self.end+=self.match.seconds
            self.next_frame=0
            self.publish()
        if self.phase!='play':
            return
        # Bound catch-up after a sleeping laptop. The wall clock still ends the round.
        self.last_step=max(self.last_step,now-.25)
        while self.last_step+.025<=min(now,self.end):
            self.match.step(.025)
            self.last_step+=.025
        if now>=self.next_frame or now>=self.end:
            self.broadcast(**self.match.snapshot(max(0,self.end-now)))
            self.next_frame=max(self.next_frame+.05,now+.035)
        if now>=self.end:
            self.finish(now)


def resume_user(u,m):
    uid,token = m.get('id'),m.get('token')
    old = users.get(uid) if type(uid) is int else None
    if (not old or old is u or not isinstance(token,str) or not token.isascii()
            or not hmac.compare_digest(old.token,token)
            or (old.until and time.monotonic()>=old.until)):
        u.send(pack(type='expired'))
        return
    # The simulation keeps the same player id, inventory and score.
    old.stop()
    u.uid,u.token,u.name = old.uid,old.token,old.name
    u.team,u.ready,u.room = old.team,old.ready,old.room
    users[uid] = u
    room = u.room
    u.send(pack(type='welcome',id=uid,name=u.name,token=u.token,resumed=True,inRoom=bool(room)))
    if room:
        room.members[room.members.index(old)] = u
        if room.host is old:
            room.host = u
        old.room = None
        room.publish()
        if room.phase=='result':
            u.send(pack(type='report',**room.match.results()))
    else:
        lobby()
    status(f'玩家 {uid} 已重连')


def detach(u,now):
    u.stop()
    if users.get(u.uid) is not u:
        return
    if u.room:
        u.until = now+REJOIN_SECONDS
        if u.room.phase=='play':
            p=u.room.match.players[u.uid]
            p.mask,p.click=0,False
        code = getattr(u.ws,'close_reason',None)
        status(f'房间 {u.room.code} 玩家 {u.uid} 连接中断，保留席位 {REJOIN_SECONDS} 秒（WebSocket {code}）')
        u.room.publish()
    else:
        del users[u.uid]
        lobby()


def expire_users(now):
    for u in list(users.values()):
        if u.until and now>=u.until:
            del users[u.uid]
            if u.room:
                status(f'房间 {u.room.code} 玩家 {u.uid} 重连超时，释放席位')
                u.room.leave(u)


def dispatch(u,m):
    check(type(m) is dict and isinstance(m.get('type'),str))
    cmd=m['type']
    if cmd=='ping':
        u.send(pack(type='pong',stamp=m.get('stamp')))
        return
    if cmd=='resume' and not u.name:
        resume_user(u,m)
        return
    if u.room:
        u.room.command(u,m)
        return
    if cmd=='hello':
        name=label(m.get('name'),12)
        check(not any(p!=u and p.name.casefold()==name.casefold() for p in users.values()),'昵称已被使用，请换一个')
        u.name=name
        users[u.uid]=u
        u.send(pack(type='welcome',id=u.uid,name=name,token=u.token))
        lobby()
        return
    check(u.name,'请先输入昵称')
    if cmd=='create':
        Room(u,m)
    elif cmd=='join':
        code=m.get('code')
        check(isinstance(code,str) and code in rooms,'房间已关闭')
        room=rooms[code]
        check(hmac.compare_digest(room.password,password(m.get('password',''))),'房间密码不正确')
        room.join(u)
    elif cmd=='quick':
        options=[r for r in rooms.values() if r.phase=='wait' and not r.password and len(r.members)<2*r.size]
        check(options,'暂无可加入的公开房间')
        max(options,key=lambda r:len(r.members)/(2*r.size)).join(u)
    elif cmd=='list':
        lobby(u)


@app.get('/')
@app.get('/index.html')
def home():
    response = Response(page,mimetype='text/html',headers={'Cache-Control':'no-cache'})
    response.set_etag(page_tag)
    return response.make_conditional(request)


@sock.route('/rift')
def connect(ws):
    if request.headers.get('Origin')!=request.host_url.rstrip('/'):
        return
    try:
        ws.sock.setsockopt(socket.IPPROTO_TCP,socket.TCP_NODELAY,1)
    except OSError:
        pass
    u=User(ws)
    threading.Thread(target=u.writer,daemon=True).start()
    try:
        while not u.closed:
            raw=ws.receive(timeout=2)
            if raw is None:
                continue
            now=time.monotonic()
            u.credit=min(90,u.credit+75*(now-u.refill))
            u.refill=now
            if u.credit<1:
                continue
            u.credit-=1
            try:
                m=json.loads(raw)
                with lock:
                    if not u.closed:
                        dispatch(u,m)
            except (ValueError,TypeError,RecursionError) as e:
                u.send(pack(type='error',text=str(e)[:100] if type(e)==ValueError else '格式无效'))
    finally:
        with lock:
            detach(u,time.monotonic())
        # Let the WebSocket reader send its close acknowledgement before WSGI returns.
        if not ws.connected:
            ws.thread.join(timeout=.5)
        # This connection has upgraded. Avoid a trailing HTTP response on the socket.
        try:
            if ws.connected:
                ws.close()
            ws.sock.shutdown(socket.SHUT_WR)
        except (OSError,ConnectionClosed):
            pass


def loop():
    previous = time.monotonic()
    last_warning = 0
    while True:
        with lock:
            now=time.monotonic()
            if rooms and now-previous>.15 and now-last_warning>5:
                status(f'服务器更新间隔过长 {(now-previous)*1000:.0f} ms，当前 {len(rooms)} 个房间')
                last_warning=now
            previous = now
            expire_users(now)
            for r in list(rooms.values()):
                try:
                    r.tick(now)
                except Exception:
                    logging.exception('房间 %s 已重置',r.code)
                    r.reset()
        time.sleep(.008)


def run():
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=5000,type=int)
    parser.add_argument('--host',default='0.0.0.0')
    parser.add_argument('--open',action='store_true')
    args=parser.parse_args()
    logging.getLogger('werkzeug').setLevel(logging.ERROR)
    server=make_server(args.host,args.port,app,threaded=True)
    url=f'http://127.0.0.1:{server.server_port}/'
    print('RIFT OPS   |   局域网对战服务器\n')
    print('本机打开',url)
    if args.host=='0.0.0.0':
        try:
            addresses=socket.gethostbyname_ex(socket.gethostname())[2]
        except OSError:
            addresses=[]
        for addr in sorted(set(addresses)):
            if any(ipaddress.ip_address(addr) in ipaddress.ip_network(s) for s in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16')):
                print(f'学生访问 http://{addr}:{server.server_port}/')
        print('请分享与学生同一网络的地址，只在可信局域网内使用。')
    print('保持窗口开启，按 Ctrl+C 停止服务。',flush=True)
    threading.Thread(target=loop,daemon=True).start()
    if args.open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    finally:
        server.server_close()


if __name__=='__main__':
    run()

