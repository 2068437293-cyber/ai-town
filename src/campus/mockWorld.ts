import * as mapData from '../../data/gentle.js';
import { Game } from '../../convex/aiTown/game';
import { GameId } from '../../convex/aiTown/ids';
import { Player } from '../../convex/aiTown/player';
import { World } from '../../convex/aiTown/world';
import { WorldMap } from '../../convex/aiTown/worldMap';
import { pathPosition } from '../../convex/util/geometry';
import { Path } from '../../convex/util/types';
import { findRoute } from '../../convex/aiTown/movement';
import { isWalkable, MAP_H, MAP_W } from './layout';

// 与原版一致的模拟数据：地图直接用 data/gentle.js，
// 移动用原版 movement.ts 的 findRoute（同样的 A* 与碰撞规则），
// 因此演示角色的轨迹在真实部署里同样合法。
export function buildDemoWorldMap(): WorldMap {
  return new WorldMap({
    width: mapData.mapwidth,
    height: mapData.mapheight,
    tileSetUrl: mapData.tilesetpath,
    tileSetDimX: mapData.tilesetpxw,
    tileSetDimY: mapData.tilesetpxh,
    tileDim: mapData.tiledim,
    bgTiles: mapData.bgtiles,
    objectTiles: mapData.objmap,
    animatedSprites: mapData.animatedsprites,
  });
}

export class DemoWanderer {
  readonly name: string;
  readonly player: Player;
  private path?: Path;
  private decideAt: number;

  constructor(
    private world: World,
    private worldMap: WorldMap,
    spawn: { x: number; y: number },
    name: string,
    id: GameId<'players'>,
  ) {
    this.name = name;
    this.player = new Player({
      id,
      lastInput: 0,
      position: { x: spawn.x, y: spawn.y },
      facing: { dx: 0, dy: 1 },
      speed: 0,
    });
    this.decideAt = 0;
  }

  update(now: number): { x: number; y: number; moving: boolean } {
    if (!this.path && now >= this.decideAt) {
      const destination = randomWalkable(this.player.position);
      const route = findRoute(this.routeGame(), now, this.player, destination);
      if (route) {
        this.path = route.path;
      }
      this.decideAt = now + 1500 + Math.random() * 4000;
    }
    if (this.path) {
      const at = pathPosition(this.path, now);
      if (at) {
        this.player.position = at.position;
        this.player.facing = at.facing;
        return { x: at.position.x, y: at.position.y, moving: true };
      }
      this.path = undefined;
      this.decideAt = Math.max(this.decideAt, now + 2000);
    }
    return { x: this.player.position.x, y: this.player.position.y, moving: false };
  }

  // findRoute 只读取 game.world.players（角色互撞检测）与 game.worldMap。
  private routeGame(): Game {
    return { world: this.world, worldMap: this.worldMap } as unknown as Game;
  }
}

export function buildDemoWorld(): {
  world: World;
  worldMap: WorldMap;
  wanderers: DemoWanderer[];
} {
  const worldMap = buildDemoWorldMap();
  const spawns = pickSpawns([
    { x: 25, y: 20 },
    { x: 35, y: 26 },
    { x: 8, y: 26 },
    { x: 48, y: 28 },
    { x: 16, y: 20 },
  ]);
  const names = ['小美', '大壮', '小雅', '阿强', '莉莉'];
  const wanderers: DemoWanderer[] = [];
  const world = new World({ nextId: 100, conversations: [], agents: [], players: [] });
  spawns.forEach((spawn, i) => {
    const id = `p:${i + 1}` as GameId<'players'>;
    const wanderer = new DemoWanderer(world, worldMap, spawn, names[i], id);
    world.players.set(id, wanderer.player);
    wanderers.push(wanderer);
  });
  return { world, worldMap, wanderers };
}

function pickSpawns(preferred: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
  const spawns: Array<{ x: number; y: number }> = [];
  for (const p of preferred) {
    if (isWalkable(p.x, p.y)) {
      spawns.push(p);
      continue;
    }
    outer: for (let r = 1; r < 6; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (isWalkable(p.x + dx, p.y + dy)) {
            spawns.push({ x: p.x + dx, y: p.y + dy });
            break outer;
          }
        }
      }
    }
  }
  return spawns;
}

function randomWalkable(avoid: { x: number; y: number }): { x: number; y: number } {
  for (let i = 0; i < 60; i++) {
    const x = Math.floor(Math.random() * MAP_W);
    const y = Math.floor(Math.random() * MAP_H);
    if (isWalkable(x, y) && (Math.abs(x - avoid.x) > 3 || Math.abs(y - avoid.y) > 3)) {
      return { x, y };
    }
  }
  return { x: Math.floor(MAP_W / 2), y: Math.floor(MAP_H / 2) };
}
