import * as mapData from '../../data/gentle.js';

// 世界坐标 → 3D 场景坐标的映射基准。
// 原版地图是 64x48 格、每格 32px（见 data/gentle.js 的 tiledim/mapwidth/mapheight），
// 3D 场景地面直接使用同一坐标系：格子 (x, y) 的中心 = ((x + 0.5) * TILE, (y + 0.5) * TILE)。
export const TILE = mapData.tiledim;
export const MAP_W = mapData.mapwidth;
export const MAP_H = mapData.mapheight;
export const SCENE_W = MAP_W * TILE;
export const SCENE_H = MAP_H * TILE;

export function isBlocked(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
  return mapData.objmap.some((layer) => layer[x][y] !== -1);
}

export function isWalkable(x: number, y: number): boolean {
  return !isBlocked(x, y);
}

const WATER_TILES = new Set([962, 1007, 1008]);

export function isWater(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
  return WATER_TILES.has(mapData.bgtiles[0][x][y]);
}

export type Rect = { x: number; y: number; w: number; h: number };

export type CampusNpc = {
  id: 'chen' | 'lin' | 'jie';
  name: string;
  role: string;
  coat: string;
  // 人物面朝角度（度）：0 = 朝南（+Y，面向默认镜头），180 = 朝北。
  face: number;
};

export type CampusBuilding = {
  id: CampusNpc['id'];
  name: string;
  rect: Rect;
  height: number;
  colors: { roof: string; front: string; side: string; accent: string };
  npc: CampusNpc;
  npcSpot: { x: number; y: number };
};

// 三个建筑都放在原版地图完全阻挡的矩形上（已用脚本对 objmap 逐格验证），
// 因此实时角色永远不可能走进建筑内部，天然避免“穿墙”。
export const BUILDINGS: CampusBuilding[] = [
  {
    id: 'chen',
    name: '图书馆',
    rect: { x: 53, y: 3, w: 8, h: 11 },
    height: 110,
    colors: { roof: '#c99277', front: '#e9cbb0', side: '#bd9984', accent: '#4c9c8d' },
    npc: { id: 'chen', name: '陈老师', role: '图书馆管理员', coat: '#4c9c8d', face: 0 },
    npcSpot: { x: 59, y: 14 },
  },
  {
    id: 'lin',
    name: '食堂',
    rect: { x: 20, y: 5, w: 10, h: 7 },
    height: 84,
    colors: { roof: '#87a4a0', front: '#f2ddaa', side: '#c2aa81', accent: '#c77c54' },
    npc: { id: 'lin', name: '小林', role: '食堂常客', coat: '#c77c54', face: 20 },
    npcSpot: { x: 25, y: 12 },
  },
  {
    id: 'jie',
    name: '社团活动室',
    rect: { x: 30, y: 34, w: 8, h: 6 },
    height: 64,
    colors: { roof: '#a6a0bb', front: '#ead6db', side: '#bca6b3', accent: '#8877aa' },
    npc: { id: 'jie', name: '阿杰', role: '活动室管理员', coat: '#8877aa', face: 180 },
    npcSpot: { x: 33, y: 33 },
  },
];

export function buildingAt(x: number, y: number): CampusBuilding | undefined {
  return BUILDINGS.find(
    (b) =>
      x >= b.rect.x && x < b.rect.x + b.rect.w && y >= b.rect.y && y < b.rect.y + b.rect.h,
  );
}

// 用稳定的哈希做伪随机抖动，保证每次渲染的布局一致（也便于测试）。
function jitter(x: number, y: number, salt: number, spread: number): number {
  const h = ((x * 73856093) ^ (y * 19349663) ^ (salt * 83492791)) >>> 0;
  return (h % (spread * 2 + 1)) - spread;
}

export type TreeSpot = {
  x: number;
  y: number;
  px: number;
  py: number;
  trunkH: number;
  canopy: number;
  canopyTop: number;
};

// 树只放在阻挡格上：角色永远不会走到树的位置。
function buildTrees(): TreeSpot[] {
  const trees: TreeSpot[] = [];
  for (let x = 2; x < MAP_W - 2; x += 4) {
    for (let y = 2; y < MAP_H - 2; y += 4) {
      if (!isBlocked(x, y) || isWater(x, y) || buildingAt(x, y)) continue;
      const jx = jitter(x, y, 1, 1);
      const jy = jitter(x, y, 2, 1);
      if (!isBlocked(x + jx, y + jy)) continue;
      const trunkH = 14 + jitter(x, y, 3, 4);
      const canopy = 20 + jitter(x, y, 4, 4);
      trees.push({
        x,
        y,
        px: (x + 0.5) * TILE + jx * 6,
        py: (y + 0.5) * TILE + jy * 6,
        trunkH,
        canopy,
        canopyTop: 9 + jitter(x, y, 5, 3),
      });
    }
  }
  return trees;
}

export const TREES: TreeSpot[] = buildTrees();

// 三个 NPC 站位之间的可走最短路（BFS，只走 walkable 格），
// 画成“道路”后与角色实际可走的通路严格一致。
export function walkablePath(
  from: { x: number; y: number },
  to: { x: number; y: number },
): Array<{ x: number; y: number }> | null {
  if (!isWalkable(from.x, from.y) || !isWalkable(to.x, to.y)) return null;
  const prev = new Int32Array(MAP_W * MAP_H).fill(-2);
  const idx = (x: number, y: number) => y * MAP_W + x;
  const start = idx(from.x, from.y);
  const goal = idx(to.x, to.y);
  prev[start] = -1;
  const queue: number[] = [start];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === goal) break;
    const cx = cur % MAP_W;
    const cy = Math.floor(cur / MAP_W);
    for (const [nx, ny] of [
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1],
    ]) {
      if (!isWalkable(nx, ny)) continue;
      const n = idx(nx, ny);
      if (prev[n] !== -2) continue;
      prev[n] = cur;
      queue.push(n);
    }
  }
  if (prev[goal] === -2) return null;
  const path: Array<{ x: number; y: number }> = [];
  let cur = goal;
  while (cur !== -1) {
    path.push({ x: cur % MAP_W, y: Math.floor(cur / MAP_W) });
    cur = prev[cur];
  }
  return path.reverse();
}

function buildTrailCells(): Array<{ x: number; y: number }> {
  const [lib, caf, act] = BUILDINGS;
  const segments = [
    [lib.npcSpot, caf.npcSpot],
    [caf.npcSpot, act.npcSpot],
    [lib.npcSpot, act.npcSpot],
  ];
  const cells = new Map<number, { x: number; y: number }>();
  for (const [a, b] of segments) {
    const path = walkablePath(a, b);
    if (!path) throw new Error(`NPC 站位之间不可达: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`);
    for (const c of path) cells.set(c.y * MAP_W + c.x, c);
  }
  return [...cells.values()];
}

export const TRAIL_CELLS: Array<{ x: number; y: number }> = buildTrailCells();

export function tileCenter(x: number, y: number): { px: number; py: number } {
  return { px: (x + 0.5) * TILE, py: (y + 0.5) * TILE };
}
