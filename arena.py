"""Authoritative simulation for one classroom match. All times are in seconds."""
import json
import math
import random
from pathlib import Path
from bots import Bot

RULES = json.loads((Path(__file__).parent / 'src/rules.json').read_text(encoding='utf-8'))
WEAPONS = RULES['weapons']
BOMB = len(WEAPONS)
THROWS, ARMORS = RULES['throwables'], RULES['armors']
PULSE, FIRE, FLASH = THROWS
ARMOR = BOMB + len(THROWS)


def pouch(ids):
    return [ids[0] if ids else BOMB, len(ids), ids]
DROP_LIFETIME = RULES['dropLifetime']
X,Z,SPAWN = (RULES['arena'][k] for k in ('x','z','spawn'))
SPREAD = RULES['spread']


def direction(yaw, pitch):
    return (-math.sin(yaw)*math.cos(pitch), math.sin(pitch), -math.cos(yaw)*math.cos(pitch))


def along(origin, vector, scale):
    return tuple(a + b*scale for a, b in zip(origin, vector))


def box_hit(pos, vector, bounds):
    lo, hi = 0, math.inf
    for v, p, (left, right) in zip(vector, pos, bounds):
        if abs(v) < 1e-9:
            if p < left or p > right:
                return math.inf
            continue
        near, far = (left-p)/v, (right-p)/v
        lo, hi = max(lo, min(near, far)), min(hi, max(near, far))
        if lo > hi:
            return math.inf
    return lo


def gear(wid):
    return [wid, WEAPONS[wid]['cap'] or 0]


class Fighter:
    def __init__(self, uid, name, team, x):
        self.uid, self.name, self.team = uid, name, team
        self.kills = self.deaths = self.coins = 0
        self.kit = [gear(1), gear(0), None, pouch([BOMB])]
        self.slot = self.previous = 1
        self.live = True
        self.spawn(x, 0)

    def spawn(self, x, safe):
        self.x, self.z = x, (-SPAWN if self.team else SPAWN)
        self.motion = 0
        self.y = self.vy = self.duck = self.pitch = 0
        self.prone,self.flat = False,0
        self.yaw = math.pi if self.team else 0
        self.hp, self.safe = 100, safe
        self.armor = self.blur = 0
        self.delay = self.swap = self.reload = self.dead = self.bomb_wait = 0
        self.mask = self.last_input = 0
        self.click = False
        for g in self.kit[1:3]:
            if g:
                g[1] = WEAPONS[g[0]]['cap']

    @property
    def eye(self):
        return (self.x, self.y+1.68-.73*self.duck-.51*self.flat, self.z)

    def select(self, slot):
        if slot not in range(4) or not self.kit[slot] or (slot == 3 and not self.kit[3][1]):
            return
        if self.slot == slot == 3:
            ids = self.kit[3][2]
            i = next((i for i,v in enumerate(ids) if v!=ids[0]),0)
            self.kit[3] = pouch(ids[i:]+ids[:i])
        if self.slot != slot:
            if slot == 3:
                self.previous = self.slot
            self.slot, self.swap, self.reload = slot, .2, 0
            self.click = False

    def dispersion(self):
        base = SPREAD['air'] if self.vy else SPREAD['idle']+SPREAD['running']*self.motion
        return base*(1-SPREAD['crouch']*self.duck)*(SPREAD['ads'] if self.mask&64 else 1)

    def pack(self):
        return [self.uid, round(self.x, 3), round(self.y, 3), round(self.z, 3), round(self.yaw, 4),
                round(self.duck, 2), self.hp, self.kills, self.deaths, round(self.dead, 2),
                self.slot, self.kit[self.slot][0], self.coins, self.kit, round(self.reload, 3),
                round(self.safe, 2), round(self.bomb_wait, 2), self.live, round(self.dispersion(),5),
                self.prone,round(self.flat,3),self.armor,round(self.blur,3)]


class Match:
    def __init__(self, users, stage, seconds):
        self.seconds = seconds
        self.t = 0
        self.score = [0, 0]
        self.events = []
        self.players = {}
        self.bots = {}
        self.drops, self.orbs, self.fires = {}, {}, {}
        self.serial = 0
        layout = RULES['maps'][stage]+RULES['terraces'][stage]
        self.boxes = [((s*x-w/2, s*x+w/2), (0,h), (s*z-d/2,s*z+d/2))
                      for s in (1,-1) for x,z,w,d,h in layout]
        offsets = [iter((0,-5,5,-11,11)) for _ in range(2)]
        for u in users:
            self.players[u.uid] = Fighter(u.uid, u.name, u.team, next(offsets[u.team]))
            if getattr(u,'difficulty',None) is not None:
                self.bots[u.uid] = Bot(u.difficulty,self.boxes,X,Z)

    def clear(self, a, b):
        delta = tuple(j-i for i,j in zip(a,b))
        return all(box_hit(a,delta,box) >= 1 for box in self.boxes)

    def cast(self, p, origin, vector, limit, size=.83):
        hit = None
        for box in self.boxes:
            limit = min(limit, box_hit(origin, vector, box))
        for other in self.players.values():
            if other.team == p.team or not other.live or not other.hp:
                continue
            radius = size/2
            height = 2-.73*other.duck-.59*other.flat
            if other.flat>.01:
                # Rotate the query into the avatar's local frame as its body tilts.
                c,s = math.cos(other.yaw),math.sin(other.yaw)
                dx,dz = origin[0]-other.x,origin[2]-other.z
                vx,vy,vz = vector
                depth = radius+.56*other.flat
                dist = box_hit((dx*c-dz*s,origin[1]-other.y,dx*s+dz*c),
                               (vx*c-vz*s,vy,vx*s+vz*c),
                               ((-radius,radius),(0,height),(-depth,depth)))
            else:
                dist = box_hit(origin,vector,((other.x-radius,other.x+radius),
                                              (other.y,other.y+height),
                                              (other.z-radius,other.z+radius)))
            if dist < limit:
                limit, hit = dist, other
        return limit, hit

    def floor(self, x, z):
        h = 0
        for (l,r),(_,top),(f,b) in self.boxes:
            if l-.34 < x < r+.34 and f-.34 < z < b+.34:
                h = max(h,top)
        return h

    def walk(self, p, dt):
        keys = p.mask
        p.duck += (float(p.prone or bool(keys & 16))-p.duck)*min(1,16*dt)
        p.flat += (float(p.prone)-p.flat)*min(1,11*dt)
        side = int(bool(keys&8))-int(bool(keys&4))
        front = int(bool(keys&1))-int(bool(keys&2))
        speed = (7.25 if p.slot == 0 else 5.9)*(1-.5*p.duck-.25*p.flat)*dt
        speed *= (.75 if keys&64 else 1)/(math.hypot(side,front) or 1)
        c,s = math.cos(p.yaw), math.sin(p.yaw)
        x,z = p.x+(c*side-s*front)*speed, p.z+(-s*side-c*front)*speed
        old_x,old_z = p.x,p.z
        if abs(x)<X-.34 and self.floor(x,p.z)<=p.y+.002:
            p.x = x
        if abs(z)<Z-.34 and self.floor(p.x,z)<=p.y+.002:
            p.z = z
        speed_ratio = min(1,math.hypot(p.x-old_x,p.z-old_z)/(5.9*dt))
        p.motion += (speed_ratio-p.motion)*(1-math.exp(-16*dt))
        ground = self.floor(p.x,p.z)
        p.vy -= 22*dt
        p.y += dt*p.vy
        if p.y <= ground:
            p.vy, p.y = 0,ground

    def drop(self, p, item, spot=None):
        if spot is None and self.floor(p.x,p.z)>0:
            spot = (p.x,self.floor(p.x,p.z),p.z)
        if spot is None:
            for turn in (0,.8,-.8,1.56,-1.56,math.pi):
                x = p.x-1.6*math.sin(p.yaw+turn)
                z = p.z-1.6*math.cos(p.yaw+turn)
                if (abs(x)<X-.4 and abs(z)<Z-.4 and not self.floor(x,z) and self.clear(p.eye,(x,.28,z))
                        and all(math.hypot(x-d[3],z-d[5])>.85 for d in self.drops.values())):
                    spot = (x,0,z)
                    break
        self.serial += 1
        pos = spot or (p.x,self.floor(p.x,p.z),p.z)
        self.drops[self.serial] = [self.serial,p.uid,item,*pos,self.t+DROP_LIFETIME]

    def replace(self, p, new, spot=None):
        slot = 1 if new[0]==0 else 2
        if p.kit[slot]:
            self.drop(p,p.kit[slot],spot)
        p.kit[slot] = new
        p.select(slot)
        p.reload,p.swap,p.click = 0,.2,False

    def nearby_primary(self, p):
        # Allow students a moment to claim new drops before bots do.
        for key,_,item,x,_,z,expires in self.drops.values():
            if (2<=item[0]<BOMB and expires-self.t<=DROP_LIFETIME-2
                    and math.hypot(p.x-x,p.z-z)<=2.25):
                return key
        return None

    def action(self, p, cmd, value):
        if not p.hp or not p.live:
            return
        if cmd == 'prone' and (p.prone or p.vy==0):
            p.prone = not p.prone
        elif cmd == 'jump' and p.vy == 0 and not p.prone:
            p.vy = 8.35
        elif cmd == 'slot' and type(value) is int:
            p.select(value)
        elif cmd == 'drop' and p.slot in (1,2):
            self.drop(p,p.kit[p.slot])
            p.kit[p.slot] = None
            p.select(1 if p.kit[1] else 2 if p.kit[2] else 0)
        elif cmd == 'reload' and p.slot in (1,2) and not p.reload:
            wid, ammo = p.kit[p.slot]
            if ammo < WEAPONS[wid]['cap']:
                p.reload = WEAPONS[wid]['reload']
        elif cmd == 'buy' and type(value) is int:
            if ARMOR<=value<ARMOR+len(ARMORS):
                spec = ARMORS[value-ARMOR]
                if p.coins>=spec['cost'] and p.armor<spec['points']:
                    p.coins -= spec['cost']
                    p.armor = spec['points']
            elif BOMB<=value<ARMOR:
                cost = THROWS[value-BOMB]['cost']
                if p.coins>=cost and p.kit[3][1]<RULES['bombMax']:
                    p.coins -= cost
                    p.kit[3] = pouch(p.kit[3][2]+[value])
            elif 2<=value<BOMB:
                if p.kit[2] and p.kit[2][0]==value:
                    p.select(2)
                elif p.coins >= WEAPONS[value]['cost']:
                    p.coins -= WEAPONS[value]['cost']
                    self.replace(p,gear(value))
        elif cmd == 'pickup' and type(value) is int and value in self.drops:
            _,_,g,x,y,z,expires = self.drops[value]
            if (self.t<expires and math.hypot(x-p.x,z-p.z)<=2.25
                    and math.dist(p.eye,(x,y+.28,z))<3.25 and self.clear(p.eye,(x,y+.28,z))):
                if g[0]>=BOMB:
                    take = min(RULES['bombMax']-p.kit[3][1],g[1])
                    p.kit[3] = pouch(p.kit[3][2]+[g[0]]*take)
                    g[1] -= take
                    if not g[1]:
                        del self.drops[value]
                    return
                del self.drops[value]
                self.replace(p,g,(x,y,z))
        elif cmd == 'click':
            if p.slot != 3:
                p.click = True
            elif not p.bomb_wait and p.kit[3][1]:
                kind = p.kit[3][0]
                p.kit[3] = pouch(p.kit[3][2][1:])
                p.bomb_wait,p.safe = .8,0
                self.serial += 1
                dx,dy,dz = direction(p.yaw,p.pitch)
                self.orbs[self.serial] = (p, p.eye, (dx*17,dy*17+4,dz*17),self.t,kind)
                self.events.append(['throw',p.uid])
                if not p.kit[3][1]:
                    p.select(p.previous)

    def damage(self, p, target, amount):
        if target.safe or not target.hp or not target.live or not p.live:
            return
        absorbed = min(target.armor,amount)
        target.armor -= absorbed
        target.hp = max(0,target.hp-amount+absorbed)
        self.events.append(['hit',p.uid,target.uid,target.hp])
        if not target.hp:
            if target.kit[2]:
                self.drop(target,target.kit[2],(target.x,self.floor(target.x,target.z),target.z))
            ids = target.kit[3][2]
            for kind in sorted(set(ids)):
                self.drop(target,[kind,ids.count(kind)])
            target.kit[1:] = [gear(0),None,pouch([])]
            target.blur = 0
            target.slot = target.previous = 1
            target.deaths += 1
            target.dead,target.mask,target.click = 3,0,False
            target.prone = False
            target.reload = 0
            p.coins += 300
            p.kills += 1
            self.score[p.team] += 1

    def fire(self, p):
        wid,ammo = p.kit[p.slot]
        spec = WEAPONS[wid]
        if wid!=1 and not ammo:
            self.action(p,'reload',0)
            return
        if wid!=1:
            p.kit[p.slot][1] -= 1
        p.delay,p.safe = spec['gap'],0
        effect = spec.get('effect')
        hits,ends = {},[]
        radius = math.sqrt(random.random())*p.dispersion() if wid!=1 else 0
        theta = random.random()*math.tau
        yaw,pitch = p.yaw+radius*math.cos(theta),p.pitch+radius*math.sin(theta)
        for i in range(spec.get('beams',1)):
            radius = (.054 if p.mask&64 else .084) if i else 0
            angle = i*math.pi/3
            vector = direction(yaw+radius*math.cos(angle),pitch+radius*math.sin(angle))
            limit,hit = self.cast(p,p.eye,vector,2.48 if wid==1 else 2*math.hypot(X,Z)+1,1.36 if wid==1 else .83)
            if hit:
                hits[hit] = hits.get(hit,0)+spec['damage']
            ends.append([round(v,2) for v in along(p.eye,vector,limit)])
        self.events.append(['shot',p.uid,wid,ends])
        for hit,amount in hits.items():
            if hit.safe:
                continue
            self.damage(p,hit,amount)
            if effect=='heal':
                gain = min(100-p.hp,spec['healAmount'])
                p.hp += gain
                self.events.append(['skill',p.uid,'heal',hit.uid,p.uid,gain])
            if effect=='arc':
                others = [u for u in self.players.values() if u.live and u.hp and u.team!=p.team and u!=hit and not u.safe
                          and math.dist(u.eye,hit.eye)<spec['arcRange'] and self.clear(hit.eye,u.eye)]
                if others:
                    other = min(others,key=lambda u:math.dist(u.eye,hit.eye))
                    self.damage(p,other,spec['arcDamage'])
                    self.events.append(['skill',p.uid,'arc',hit.uid,other.uid,spec['arcDamage']])
        if ammo==1:
            self.action(p,'reload',0)

    def update_orbs(self, dt):
        for key,(owner,pos,vel,born,kind) in list(self.orbs.items()):
            dx,dy,dz = vel
            delta = (dx*dt,dy*dt-8*dt*dt,dz*dt)
            edge = min(((limit-math.copysign(1,v)*value)/abs(v)
                        for value,v,limit in zip(pos,delta,(X,0,Z))
                        if v and (limit or v<0)),default=100)
            limit,_ = self.cast(owner,pos,delta,edge,.94)
            if limit>1 and self.t-born<4:
                self.orbs[key] = (owner,along(pos,delta,1),(dx,dy-16*dt,dz),born,kind)
                continue
            center = along(pos,delta,max(0,min(1,limit)-.02))
            del self.orbs[key]
            if kind==BOMB+1:
                x,y,z = center
                top = max((h for (l,r),(_,h),(f,b) in self.boxes
                           if l<=x<=r and f<=z<=b and h<=y+.03),default=0)
                self.fires[key] = [owner,(x,top+.035,z),self.t,0]
                continue
            self.events.append(['wave',center,kind])
            for u in self.players.values():
                if not (u.live and u.hp) or u.safe:
                    continue
                if u.team==owner.team and not (kind==BOMB+2 and u is owner):
                    continue
                d = math.dist(center,u.eye)
                spec = THROWS[kind-BOMB]
                if d<spec['radius'] and self.clear(center,u.eye):
                    if kind==BOMB+2:
                        u.blur = FLASH['duration']
                    else:
                        self.damage(owner,u,PULSE['damage'] if d<PULSE['innerRadius'] else PULSE['outerDamage'])

        for key,zone in list(self.fires.items()):
            owner,center,born,tick = zone
            age = self.t-born+1e-8
            if age>=FIRE['duration']:
                del self.fires[key]
                continue
            if age<tick*FIRE['interval']:
                continue
            zone[3] += 1
            x,y,z = center
            for u in self.players.values():
                if (u.team!=owner.team and u.live and u.hp and abs(u.y-y)<1.25
                        and math.hypot(u.x-x,u.z-z)<FIRE['radius'] and self.clear(center,u.eye)):
                    self.damage(owner,u,FIRE['damage'])

    def step(self, dt):
        self.t += dt
        for key in [k for k,d in self.drops.items() if self.t+1e-8>=d[-1]]:
            del self.drops[key]
        for p in self.players.values():
            p.blur = max(0,p.blur-dt-1e-12)
        self.update_orbs(dt)
        for p in self.players.values():
            if not p.live:
                continue
            if not p.hp:
                p.dead = max(0,p.dead-dt)
                if not p.dead:
                    z = -SPAWN if p.team else SPAWN
                    def safety(x):
                        return min((math.hypot(x-q.x,z-q.z) for q in self.players.values()
                                    if q.live and q.hp),default=0)+random.random()
                    p.spawn(max([0,-5,5,-11,11,-15,15],key=safety),1.6)
                    if p.uid in self.bots:
                        self.bots[p.uid].reset()
                continue
            if p.uid in self.bots:
                if p.blur:
                    p.mask,p.click = 0,False
                else:
                    self.bots[p.uid].update(self,p)
            elif self.t-p.last_input>.6:
                p.mask = 0
            self.walk(p,dt)
            p.safe = max(0,p.safe-dt)
            p.swap = max(0,p.swap-dt)
            p.bomb_wait = max(0,p.bomb_wait-dt)
            p.delay = max(0,p.delay-dt)
            if p.reload:
                p.reload = max(0,p.reload-dt)
                if not p.reload:
                    p.kit[p.slot][1] = WEAPONS[p.kit[p.slot][0]]['cap']
            if p.slot!=3 and (p.click or p.mask&32) and not (p.reload or p.swap or p.delay):
                self.fire(p)
            p.click = False

    def snapshot(self, left):
        events,self.events = self.events,[]
        return dict(type='snapshot',left=round(left,3),score=self.score,players=[p.pack() for p in self.players.values()],
                    drops=[[*d[:-1],round(d[-1]-self.t,3)] for d in self.drops.values()],
                    orbs=[[k,*pos,kind] for k,(_,pos,_,_,kind) in self.orbs.items()],
                    fires=[[k,*pos,round(born+FIRE['duration']-self.t,3)]
                           for k,(_,pos,born,_) in self.fires.items()],events=events)

    def results(self):
        ranking = sorted(self.players.values(),key=lambda p:(-p.kills,p.deaths))
        return dict(score=self.score,rows=[dict(id=p.uid,name=p.name,team=p.team,kills=p.kills,
                    deaths=p.deaths,online=p.live) for p in ranking])

