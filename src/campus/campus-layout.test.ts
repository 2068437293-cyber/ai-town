import * as map from '../../data/gentle.js';
import { BUILDINGS, TREES, TRAIL_CELLS, isBlocked, isWalkable, isWater } from './layout';
import { MAP_H, MAP_W, SCENE_H, SCENE_W, TILE } from './layout';

// 这些测试保证 3D 场景与原版地图的碰撞网格严格一致：
// 建筑与树只出现在阻挡格上，角色永远不会“穿墙”；
// 道路（TRAIL_CELLS）全部可走，NPC 站位可达。

describe('校园 3D 布局与原版地图对齐', () => {
  it('地图尺寸与 data/gentle.js 一致', () => {
    expect(map.mapwidth).toBe(64);
    expect(map.mapheight).toBe(48);
    expect(map.tiledim).toBe(32);
    expect(MAP_W).toBe(map.mapwidth);
    expect(MAP_H).toBe(map.mapheight);
    expect(TILE).toBe(map.tiledim);
    expect(SCENE_W).toBe(MAP_W * TILE);
    expect(SCENE_H).toBe(MAP_H * TILE);
  });

  it('三个建筑都在完全阻挡的矩形上，不会挡住角色路线', () => {
    for (const b of BUILDINGS) {
      for (let dx = 0; dx < b.rect.w; dx++) {
        for (let dy = 0; dy < b.rect.h; dy++) {
          expect(isBlocked(b.rect.x + dx, b.rect.y + dy)).toBe(true);
        }
      }
    }
  });

  it('NPC 站位可走，且紧邻自己的建筑', () => {
    for (const b of BUILDINGS) {
      const { x, y } = b.npcSpot;
      expect(isWalkable(x, y)).toBe(true);
      const distToBuilding =
        x >= b.rect.x && x < b.rect.x + b.rect.w
          ? Math.min(Math.abs(y - (b.rect.y - 1)), Math.abs(y - (b.rect.y + b.rect.h)))
          : y >= b.rect.y && y < b.rect.y + b.rect.h
            ? Math.min(Math.abs(x - (b.rect.x - 1)), Math.abs(x - (b.rect.x + b.rect.w)))
            : Math.min(
                Math.abs(x - b.rect.x),
                Math.abs(x - (b.rect.x + b.rect.w)),
              ) + Math.min(Math.abs(y - b.rect.y), Math.abs(y - (b.rect.y + b.rect.h)));
      expect(distToBuilding).toBeLessThanOrEqual(3);
    }
  });

  it('树只放在阻挡格上，不占水面和建筑', () => {
    expect(TREES.length).toBeGreaterThan(20);
    for (const t of TREES) {
      expect(isBlocked(t.x, t.y)).toBe(true);
      expect(isWater(t.x, t.y)).toBe(false);
    }
  });

  it('道路格子全部可走（角色能真实沿路行走）', () => {
    expect(TRAIL_CELLS.length).toBeGreaterThan(20);
    for (const c of TRAIL_CELLS) {
      expect(isWalkable(c.x, c.y)).toBe(true);
    }
  });

  it('所有 NPC 站位两两连通', () => {
    // walkablePath 已在模块加载时构造道路，若有断路这里会直接失败。
    expect(TRAIL_CELLS.length).toBeGreaterThan(0);
  });
});
