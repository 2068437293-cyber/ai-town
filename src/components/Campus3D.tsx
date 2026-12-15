import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import {
  BUILDINGS,
  CampusBuilding,
  SCENE_H,
  SCENE_W,
  TILE,
  TREES,
  tileCenter,
} from '../campus/layout';
import { paintGround } from '../campus/ground';
import { DemoWanderer, buildDemoWorld } from '../campus/mockWorld';
import {
  AI_LINE_BUDGET,
  CampusNpcId,
  QuestStage,
  STAGE_LABEL,
  aiEndpointConfigured,
  applyAction,
  getAiCallsUsed,
  loadStage,
  npcInteraction,
  requestAiLine,
  resetAiUsage,
  saveStage,
} from '../campus/quest';
import { ServerGame } from '../hooks/serverGame';
import { SelectElement } from './Player';
import { GameId } from '../../convex/aiTown/ids';
import { locationFields, playerLocation } from '../../convex/aiTown/location';
import { useHistoricalValue } from '../hooks/useHistoricalValue';
import './Campus3D.css';

// 3D 面片：与独立预览 campus-3d.html 相同的 CSS 3D 数学，
// 地面坐标系 = 原版世界坐标系（格子 × TILE 像素）。
function Face({
  x,
  y,
  w,
  h,
  color,
  transform,
  className,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  transform: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={className ? `c3d-face ${className}` : 'c3d-face'}
      style={{
        left: x,
        top: y,
        width: w,
        height: h,
        background: color,
        transform,
        boxShadow: 'inset 0 0 0 1px rgba(40,59,48,0.08)',
      }}
    >
      {children}
    </div>
  );
}

function Box({
  x,
  y,
  w,
  d,
  h,
  colors,
  z = 0,
}: {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  colors: [string, string, string];
  z?: number;
}) {
  const [roof, front, side] = colors;
  return (
    <>
      <Face x={x} y={y} w={w} h={d} color={roof} transform={`translateZ(${z + h}px)`} />
      <Face
        x={x}
        y={y + d}
        w={w}
        h={h}
        color={front}
        transform={`translateZ(${z + h}px) rotateX(-90deg)`}
      />
      <Face
        x={x + w}
        y={y}
        w={d}
        h={h}
        color={side}
        transform={`translateZ(${z}px) rotateZ(90deg) rotateX(90deg)`}
      />
      <Face
        x={x + w}
        y={y + d}
        w={w}
        h={h}
        color={front}
        transform={`translateZ(${z + h}px) rotateZ(180deg) rotateX(-90deg)`}
      />
      <Face
        x={x}
        y={y + d}
        w={d}
        h={h}
        color={side}
        transform={`translateZ(${z}px) rotateZ(-90deg) rotateX(90deg)`}
      />
    </>
  );
}

function Building3D({ building }: { building: CampusBuilding }) {
  const inset = 10;
  const x = building.rect.x * TILE + inset;
  const y = building.rect.y * TILE + inset;
  const w = building.rect.w * TILE - inset * 2;
  const d = building.rect.h * TILE - inset * 2;
  const h = building.height;
  const { roof, front, side, accent } = building.colors;
  const doorX = w / 2 - 14;
  const windows = [];
  const usableW = doorX - 16;
  const step = Math.max(26, Math.floor(usableW / 34) + 26);
  for (let wx = 12; wx < doorX - 10; wx += step) {
    windows.push(wx);
    windows.push(w - wx - 14);
  }
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, zIndex: 3, transformStyle: 'preserve-3d' }} aria-hidden="true">
      <Box x={x} y={y} w={w} d={d} h={h} colors={[roof, front, side]} />
      {/* 屋檐 */}
      <Box x={x - 6} y={y - 6} w={w + 12} d={d + 12} h={5} colors={[accent, accent, side]} z={h} />
      {/* 屋顶立式大招牌：立在南檐上方，缩放后依然可读 */}
      <div
        className="c3d-roofsign"
        style={
          {
            left: x + w / 2 - building.name.length * 13 - 13,
            top: y + d,
            transform: `translateZ(${h + 53}px) rotateX(-90deg)`,
            '--c3d-accent': accent,
          } as CSSProperties
        }
      >
        {building.name}
      </div>
      {/* 南墙装饰：窗户 / 门 */}
      <Face
        x={x}
        y={y + d}
        w={w}
        h={h}
        color="transparent"
        transform={`translateZ(${h}px) rotateX(-90deg)`}
      >
        {windows.map((wx, i) => (
          <div
            key={i}
            className="c3d-wall-window"
            style={{ left: wx, top: Math.min(26, h * 0.28), width: 14, height: 16 }}
          />
        ))}
        <div
          className="c3d-wall-door"
          style={{ left: doorX, top: h - 34, width: 28, height: 34 }}
        />

      </Face>
    </div>
  );
}

function Tree3D({ px, py, trunkH, canopy, canopyTop }: (typeof TREES)[number]) {
  const half = canopy / 2;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, zIndex: 2, transformStyle: 'preserve-3d' }} aria-hidden="true">
      <Box x={px - 2} y={py - 2} w={4} d={4} h={trunkH} colors={['#80624d', '#80624d', '#6c5240']} />
      <Box
        x={px - half}
        y={py - half}
        w={canopy}
        d={canopy}
        h={14}
        colors={['#81a478', '#689267', '#547b56']}
        z={trunkH - 4}
      />
      <Box
        x={px - half * 0.6}
        y={py - half * 0.6}
        w={canopy * 0.6}
        d={canopy * 0.6}
        h={canopyTop}
        colors={['#a1bb88', '#82a376', '#6c925f']}
        z={trunkH + 10}
      />
    </div>
  );
}

// 立体小人：头/躯干/四肢全部由 CSS 3D 盒子拼成，站在场景地面上，
// 走路时手脚摆动、身体颠簸，待机时轻微呼吸。
const SKIN_BOX: [string, string, string] = ['#eec49f', '#e7b089', '#d6a27c'];
const HAIR_BOX: [string, string, string] = ['#5a443c', '#4a3430', '#3d2b26'];
const PANTS_BOX: [string, string, string] = ['#46536b', '#3f4a56', '#39424e'];

function facingAngle(dx: number, dy: number): number {
  return (Math.atan2(-dx, dy) * 180) / Math.PI;
}

function Figure({
  coat,
  label,
  onClick,
  facing = 0,
  moving = false,
}: {
  coat: string;
  label: ReactNode;
  onClick?: () => void;
  facing?: number;
  moving?: boolean;
}) {
  const coatBox: [string, string, string] = [
    'color-mix(in oklab, var(--c3d-coat) 86%, white)',
    'var(--c3d-coat)',
    'color-mix(in oklab, var(--c3d-coat) 70%, #20241f)',
  ];
  return (
    <button
      type="button"
      className="c3d-marker"
      style={{ '--c3d-coat': coat } as CSSProperties}
      onClick={onClick}
    >
      <span className="c3d-shadow" aria-hidden="true" />
      <span
        className={`c3d-person${moving ? ' c3d-walk' : ' c3d-idle'}`}
        style={{ transform: `rotateZ(${facing}deg)` }}
        aria-hidden="true"
      >
        <span className="c3d-limb c3d-leg c3d-leg-a" style={{ left: -3.5 }}>
          <Box x={-2} y={-2.5} w={4} d={5} h={13} z={-13} colors={PANTS_BOX} />
        </span>
        <span className="c3d-limb c3d-leg c3d-leg-b" style={{ left: 3.5 }}>
          <Box x={-2} y={-2.5} w={4} d={5} h={13} z={-13} colors={PANTS_BOX} />
        </span>
        <span className="c3d-torso">
          <Box x={-7} y={-4.5} w={14} d={9} h={15} z={13} colors={coatBox} />
          <Box x={-5.5} y={-5.5} w={11} d={11} h={11} z={28} colors={SKIN_BOX} />
          <Box x={-6} y={-6} w={12} d={12} h={3.5} z={39} colors={HAIR_BOX} />
        </span>
        <span className="c3d-limb c3d-arm c3d-arm-a" style={{ left: -9 }}>
          <Box x={-2} y={-2} w={4} d={4} h={12} z={-11} colors={coatBox} />
        </span>
        <span className="c3d-limb c3d-arm c3d-arm-b" style={{ left: 9 }}>
          <Box x={-2} y={-2} w={4} d={4} h={12} z={-11} colors={coatBox} />
        </span>
      </span>
      <span className="c3d-person-label">{label}</span>
    </button>
  );
}

// 实时角色：与 2D 视图（Player.tsx）同一套 Convex 世界状态与位置插值。
function LivePlayer3D({
  game,
  playerId,
  historicalTime,
  setSelectedElement,
  coat,
}: {
  game: ServerGame;
  playerId: GameId<'players'>;
  historicalTime: number | undefined;
  setSelectedElement?: SelectElement;
  coat: string;
}) {
  const player = game.world.players.get(playerId);
  const description = game.playerDescriptions.get(playerId);
  const locationBuffer = game.world.historicalLocations?.get(playerId);
  const historicalLocation = useHistoricalValue(
    locationFields,
    historicalTime,
    player ? playerLocation(player) : undefined,
    locationBuffer,
  );
  if (!player || !description || !historicalLocation) {
    return null;
  }
  const px = historicalLocation.x * TILE + TILE / 2;
  const py = historicalLocation.y * TILE + TILE / 2;
  const angle = facingAngle(historicalLocation.dx, historicalLocation.dy);
  return (
    <div style={{ position: 'absolute', left: px, top: py, width: 0, height: 0, zIndex: 5, transformStyle: 'preserve-3d' }}>
      <Figure
        coat={coat}
        label={<span className="c3d-label">{description.name}</span>}
        facing={angle}
        moving={historicalLocation.speed > 0.01}
        onClick={() => setSelectedElement?.({ kind: 'player', id: playerId })}
      />
    </div>
  );
}

// 演示角色：用原版 findRoute 在真实地图上寻路，位置插值走原版 pathPosition。
function DemoAvatar({ wanderer, coat }: { wanderer: DemoWanderer; coat: string }) {
  const [pos, setPos] = useState(() => wanderer.update(Date.now()));
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setPos(wanderer.update(Date.now()));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [wanderer]);
  const px = pos.x * TILE + TILE / 2;
  const py = pos.y * TILE + TILE / 2;
  return (
    <div style={{ position: 'absolute', left: px, top: py, width: 0, height: 0, zIndex: 5, transformStyle: 'preserve-3d' }}>
      <Figure
        coat={coat}
        label={<span className="c3d-label">{wanderer.name}</span>}
        facing={facingAngle(pos.facing.dx, pos.facing.dy)}
        moving={pos.moving}
      />
    </div>
  );
}

const DEMO_COATS = ['#c77c54', '#8877aa', '#4c9c8d', '#b3822f', '#5b7fa6'];
const LIVE_COATS = ['#b3822f', '#5b7fa6', '#8a6b9e', '#4c9c8d', '#c77c54', '#8877aa', '#6b8f3f', '#a25b5b'];

type Props = {
  demo?: boolean;
  game?: ServerGame;
  historicalTime?: number;
  setSelectedElement?: SelectElement;
  width: number;
  height: number;
};

export default function Campus3D({ demo, game, historicalTime, setSelectedElement, width, height }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const groundRef = useRef<HTMLCanvasElement>(null);
  const camera = useRef({ turn: -23, tilt: 49, zoom: 1 });
  const drag = useRef<{ x: number; y: number; turn: number; tilt: number } | null>(null);

  const demoWorld = useMemo(() => (demo ? buildDemoWorld() : undefined), [demo]);

  const [stage, setStage] = useState<QuestStage>(() => loadStage());
  const [dialogNpc, setDialogNpc] = useState<CampusNpcId | null>(null);
  const [dialogStage, setDialogStage] = useState<QuestStage | null>(null);
  const [aiLine, setAiLine] = useState<string | null>(null);
  const [aiUsed, setAiUsed] = useState(getAiCallsUsed());
  const [hint, setHint] = useState('');

  const livePlayerIds = useMemo(
    () => (demo || !game ? [] : [...game.world.players.keys()]),
    [demo, game],
  );

  const applyCamera = () => {
    const world = worldRef.current;
    const stageEl = stageRef.current;
    if (!world || !stageEl) return;
    // 默认俯仰 49u{00B0} 时地面投影被 cos(49u{00B0})u{2248}0.66 压缩，再留 200px 给建筑与人物的立体高度；
    // 利用率 1.15 让默认取景占满视口，多余地图边缘由 overflow 裁掉。
    const base = Math.min(
      1.5,
      (stageEl.clientWidth * 1.15) / SCENE_W,
      (stageEl.clientHeight * 1.15) / (SCENE_H * 0.66 + 200),
    );
    const { turn, tilt, zoom } = camera.current;
    world.style.setProperty('--turn', `${turn}deg`);
    world.style.setProperty('--tilt', `${tilt}deg`);
    // 先把世界中心平移到舞台中心，再缩放旋转，保证任何视口下场景都居中可见。
    world.style.transform = `translate(-50%, -50%) scale(${base * zoom}) rotateX(${tilt}deg) rotateZ(${turn}deg)`;
    world.style.width = `${SCENE_W}px`;
    world.style.height = `${SCENE_H}px`;
  };

  useEffect(() => {
    if (!groundRef.current) return;
    paintGround(groundRef.current);
  }, []);

  useEffect(() => {
    applyCamera();
  }, [width, height]);

  // React 18 的 onWheel 是被动监听，preventDefault 无效，这里用原生非被动监听。
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.current.zoom = Math.min(
        2.6,
        Math.max(0.6, camera.current.zoom * Math.exp(-e.deltaY * 0.001)),
      );
      applyCamera();
    };
    stageEl.addEventListener('wheel', onWheel, { passive: false });
    return () => stageEl.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    drag.current = { x: e.clientX, y: e.clientY, turn: camera.current.turn, tilt: camera.current.tilt };
    stageRef.current?.setPointerCapture(e.pointerId);
    stageRef.current?.classList.add('c3d-dragging');
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag.current) return;
    camera.current.turn = drag.current.turn + (e.clientX - drag.current.x) * 0.45;
    camera.current.tilt = Math.max(
      20,
      Math.min(73, drag.current.tilt - (e.clientY - drag.current.y) * 0.22),
    );
    applyCamera();
  };
  const endDrag = () => {
    drag.current = null;
    stageRef.current?.classList.remove('c3d-dragging');
  };
  const rotateBy = (deg: number) => {
    camera.current.turn += deg;
    applyCamera();
  };
  const resetCamera = () => {
    camera.current = { turn: -23, tilt: 49, zoom: 1 };
    applyCamera();
  };

  const openNpc = (npc: CampusNpcId) => {
    setDialogNpc(npc);
    setDialogStage(stage);
    setAiLine(null);
    setHint('');
    const interaction = npcInteraction(npc, stage);
    if (interaction.action && aiEndpointConfigured()) {
      // 关键剧情节点尝试 AI 加一句风味对白；预算 3 次，失败回退固定对白。
      requestAiLine(npc, stage).then((line) => {
        setAiLine(line);
        setAiUsed(getAiCallsUsed());
      });
    }
  };

  const doAction = () => {
    if (!dialogNpc || dialogStage === null) return;
    const next = applyAction(dialogNpc, dialogStage);
    if (!next) return;
    setStage(next);
    saveStage(next);
    setDialogStage(next);
    setAiLine(null);
  };

  const restartQuest = () => {
    setStage('notStarted');
    saveStage('notStarted');
    resetAiUsage();
    setAiUsed(0);
    setDialogNpc(null);
    setDialogStage(null);
    setAiLine(null);
  };

  const interaction =
    dialogNpc && dialogStage !== null ? npcInteraction(dialogNpc, dialogStage) : null;
  const dialogNpcInfo = BUILDINGS.find((b) => b.id === dialogNpc)?.npc;
  const liveSelectedHint = hint ? (
    <div className="c3d-say" role="status">{hint}</div>
  ) : null;

  return (
    <div className="c3d-root">
      <div className="c3d-mode">
        {demo
          ? '3D 校园 · 规则模式演示（无需 API Key）'
          : '3D 校园 · 实时模式（读取 Convex 世界状态）'}
      </div>
      <div
        className="c3d-stage"
        ref={stageRef}
        aria-label="3D 校园地图：拖动旋转视角，滚轮缩放"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="c3d-world" ref={worldRef}>
          <canvas className="c3d-ground" ref={groundRef} />
          {BUILDINGS.map((b) => (
            <Building3D key={b.id} building={b} />
          ))}
          {TREES.map((t, i) => (
            <Tree3D key={i} {...t} />
          ))}
          {BUILDINGS.map((b) => {
            const { px, py } = tileCenter(b.npcSpot.x, b.npcSpot.y);
            return (
              <div
                key={`npc-${b.id}`}
                style={{ position: 'absolute', left: px, top: py, width: 0, height: 0, zIndex: 6, transformStyle: 'preserve-3d' }}
              >
                <Figure
                  coat={b.npc.coat}
                  label={
                    <span className="c3d-label">
                      {b.npc.name} · {b.name}
                    </span>
                  }
                  facing={b.npc.face}
                  onClick={() => openNpc(b.id)}
                />
              </div>
            );
          })}
          {demo
            ? demoWorld?.wanderers.map((w, i) => (
                <DemoAvatar key={w.name} wanderer={w} coat={DEMO_COATS[i % DEMO_COATS.length]} />
              ))
            : livePlayerIds.map((id, i) => (
                <LivePlayer3D
                  key={id}
                  game={game!}
                  playerId={id}
                  historicalTime={historicalTime}
                  setSelectedElement={(el) => {
                    setSelectedElement?.(el);
                    const name = el ? game?.playerDescriptions.get(el.id)?.name : undefined;
                    setHint(name ? `已选中实时角色「${name}」，聊天记录见右侧面板。` : '');
                  }}
                  coat={LIVE_COATS[i % LIVE_COATS.length]}
                />
              ))}
        </div>
      </div>
      <div className="c3d-dialog">
        <div className="c3d-quest-chip">
          <b>任务：寻找蓝色笔记本</b>
          <span>{STAGE_LABEL[stage]}</span>
        </div>
        {liveSelectedHint ??
          (interaction && dialogNpcInfo ? (
            <div className="c3d-say" role="status">
              <b>{dialogNpcInfo.name}：</b>
              {interaction.lines.join(' ')}
              {aiLine ? <span> {aiLine}（AI）</span> : null}
            </div>
          ) : (
            <div className="c3d-say">
              点击地图上的角色：陈老师、小林、阿杰推进任务
              {demo ? '；小美、大壮等同学为演示角色，用原版寻路算法移动。' : '；实时角色选中后可在右侧查看聊天。'}
            </div>
          ))}
        <div className="c3d-actions">
          {interaction?.action && (
            <button type="button" className="c3d-primary" onClick={doAction}>
              {interaction.action.label}
            </button>
          )}
          {stage === 'done' && (
            <button type="button" onClick={restartQuest}>
              重新开始任务
            </button>
          )}
        </div>
        <div className="c3d-controls">
          <button type="button" onClick={() => rotateBy(-30)}>
            左转
          </button>
          <button type="button" onClick={() => rotateBy(30)}>
            右转
          </button>
          <button type="button" onClick={resetCamera}>
            重置视角
          </button>
          <span className="c3d-ai-note">
            AI 对白 {aiUsed}/{AI_LINE_BUDGET} · {aiEndpointConfigured() ? '已配置端点' : '未配置端点，使用固定对白'}
          </span>
        </div>
      </div>
    </div>
  );
}
