"""Server-side opponents for LAN rooms. No client connection or player privileges."""
import heapq
import math
import random
from functools import lru_cache


@lru_cache(maxsize=3)
def navigation(boxes, width, depth):
    # Match the clearance used by Match.floor. Avoid cutting across corners.
    nodes = {(x,z) for x in range(1-width,width) for z in range(1-depth,depth)
             if not any(l-.34<x<r+.34 and f-.34<z<b+.34 for (l,r),_,(f,b) in boxes)}
    return {(x,z): [(x+dx,z+dz) for dx in (-1,0,1) for dz in (-1,0,1)
                    if (dx or dz) and (x+dx,z+dz) in nodes and (x+dx,z) in nodes and (x,z+dz) in nodes]
            for x,z in nodes}


def nearest(grid, p):
    node = round(p.x),round(p.z)
    if node in grid:
        return node
    return min(grid, key=lambda n:(p.x-n[0])**2+(p.z-n[1])**2)


def route(grid, start, goal):
    # A* with the next waypoint at the end for O(1) removal.
    parent, cost = {start:None}, {start:0}
    pending = [(0,start)]
    while pending:
        _, node = heapq.heappop(pending)
        if node == goal:
            path = []
            while node != start:
                path.append(node)
                node = parent[node]
            return path
        for n in grid[node]:
            new = cost[node]+(1 if n[0]==node[0] or n[1]==node[1] else 1.414)
            if new < cost.get(n,math.inf):
                parent[n],cost[n] = node,new
                heapq.heappush(pending,(new+math.hypot(goal[0]-n[0],goal[1]-n[1]),n))
    return []


class Bot:
    def __init__(self, level, boxes, width, depth):
        self.grid = navigation(tuple(boxes),width,depth)
        self.reaction, self.accuracy, self.interval = (
            (.72,.25,.66), (.44,.45,.48), (.25,.66,.35)
        )[level]
        self.reset()

    def reset(self):
        self.think_at = random.uniform(0,.15)
        self.next_action = self.next_turn = self.replan = 0
        self.target = None
        self.path = []

    def decide(self, match, p):
        now = match.t
        self.think_at = now + random.uniform(.12,.2)
        enemies = sorted((q for q in match.players.values() if q.live and q.hp and q.team!=p.team),
                         key=lambda q:math.hypot(q.x-p.x,q.z-p.z))
        visible = next((q for q in enemies if not q.safe and math.dist(p.eye,q.eye)<26
                        and match.clear(p.eye,q.eye)), None)
        if visible is not self.target:
            self.target = visible
            self.next_action = now + self.reaction
            self.replan = 0
        if visible or not enemies:
            self.path.clear()
        elif now>=self.replan or not self.path:
            self.replan = now+random.uniform(.8,1.2)
            start = nearest(self.grid,p)
            self.path = route(self.grid,start,nearest(self.grid,enemies[0]))
            if math.hypot(start[0]-p.x,start[1]-p.z)>.54:
                self.path.append(start)
        if not p.kit[2] and match.drops:
            key = match.nearby_primary(p)
            if key is not None:
                match.action(p,'pickup',key)
        if not p.kit[2] and p.coins>=600:
            match.action(p,'buy',3)

    def update(self, match, p):
        now = match.t
        if now>=self.think_at:
            self.decide(match,p)
        p.mask = 0
        q = self.target
        if q and q.live and q.hp and not q.safe:
            distance = math.hypot(q.x-p.x,q.z-p.z)
            p.yaw = math.atan2(p.x-q.x,p.z-q.z)
            if now>=self.next_turn:
                self.side = random.choice((4,8,0))
                self.next_turn = now+random.uniform(.55,1.35)
            p.mask = self.side | (1 if distance>13 else 2 if distance<4 else 0)
            if now>=self.next_action and not (p.delay or p.swap or p.reload):
                self.next_action = now+self.interval*random.uniform(.9,1.1)
                if match.clear(p.eye,q.eye):
                    p.pitch = math.atan2(q.eye[1]-p.eye[1],distance)
                    if random.random()>self.accuracy:
                        p.yaw += random.choice((-1,1))*math.atan2(random.uniform(.85,2),distance)
                    match.action(p,'click',None)
            return
        while self.path:
            x,z = self.path[-1]
            if math.hypot(p.x-x,p.z-z)>.16:
                p.yaw = math.atan2(p.x-x,p.z-z)
                p.mask = 1
                break
            self.path.pop()

