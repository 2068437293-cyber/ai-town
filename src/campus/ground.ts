import {
  MAP_H,
  MAP_W,
  TILE,
  TRAIL_CELLS,
  buildingAt,
  isBlocked,
  isWater,
} from './layout';

// 用低饱和度的“微缩校园”配色重绘原版地图：
// 草地 = 可行走格，灌木色 = 阻挡格，水色 = 原版水地块，
// 沙色道路 = 三个 NPC 站位之间经 BFS 验证的可走最短路。
// 因此 3D 地面与原版碰撞网格严格一致：角色只会走在绿色与道路上。
const COLOR_LAWN = [183, 211, 164];
const COLOR_BLOCKED = [122, 163, 115];
const COLOR_WATER = [155, 201, 200];
const COLOR_TRAIL = [235, 226, 206];
const COLOR_RIM = [216, 227, 194];
const COLOR_APRON = [201, 183, 160];

function hash(x: number, y: number, salt: number): number {
  return (((x * 73856093) ^ (y * 19349663) ^ (salt * 83492791)) >>> 0) % 1000;
}

function fill(ctx: CanvasRenderingContext2D, rgb: number[], x: number, y: number, delta: number) {
  const r = Math.max(0, Math.min(255, rgb[0] + delta));
  const g = Math.max(0, Math.min(255, rgb[1] + delta));
  const b = Math.max(0, Math.min(255, rgb[2] + delta));
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
}

export function paintGround(canvas: HTMLCanvasElement) {
  canvas.width = MAP_W * TILE;
  canvas.height = MAP_H * TILE;
  const ctx = canvas.getContext('2d')!;
  const trail = new Set(TRAIL_CELLS.map((c) => c.y * MAP_W + c.x));

  for (let x = 0; x < MAP_W; x++) {
    for (let y = 0; y < MAP_H; y++) {
      if (isWater(x, y)) {
        fill(ctx, COLOR_WATER, x, y, hash(x, y, 1) / 1000 * 6 - 3);
        continue;
      }
      if (buildingAt(x, y)) {
        fill(ctx, COLOR_APRON, x, y, 0);
        continue;
      }
      if (isBlocked(x, y)) {
        fill(ctx, COLOR_BLOCKED, x, y, hash(x, y, 2) / 1000 * 10 - 5);
        continue;
      }
      if (trail.has(y * MAP_W + x)) {
        fill(ctx, COLOR_TRAIL, x, y, hash(x, y, 3) / 1000 * 8 - 4);
        continue;
      }
      // 草地加轻微的割草条纹，避免大色块的方块感。
      const stripe = x % 8 < 4 ? 3 : -3;
      fill(ctx, COLOR_LAWN, x, y, hash(x, y, 4) / 1000 * 8 - 4 + stripe);
    }
  }

  // 水域边缘加一圈浅色湖岸，让池塘轮廓更柔和。
  ctx.fillStyle = `rgb(${COLOR_RIM.join(',')})`;
  for (let x = 0; x < MAP_W; x++) {
    for (let y = 0; y < MAP_H; y++) {
      if (isWater(x, y)) continue;
      const nearWater =
        isWater(x - 1, y) || isWater(x + 1, y) || isWater(x, y - 1) || isWater(x, y + 1);
      if (nearWater && !isBlocked(x, y)) {
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x * TILE + TILE * 0.25, y * TILE + TILE * 0.25, TILE * 0.5, TILE * 0.5);
        ctx.globalAlpha = 1;
      }
    }
  }

  // 道路压上一层柔和的描边，形成连贯的路感。
  for (const c of TRAIL_CELLS) {
    ctx.strokeStyle = 'rgba(232,223,199,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x * TILE + 1, c.y * TILE + 1, TILE - 2, TILE - 2);
  }
}
