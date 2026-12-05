// 校园寻物任务：接任务 → 问线索 → 取回笔记本 → 交还 → 完成。
// 状态推进由代码控制：每个 NPC 只在特定阶段给出行动按钮，
// 因此无法跳过步骤，也无法重复领取。

export type QuestStage = 'notStarted' | 'accepted' | 'clue' | 'retrieved' | 'done';
export type CampusNpcId = 'chen' | 'lin' | 'jie';

export const STAGE_ORDER: QuestStage[] = ['notStarted', 'accepted', 'clue', 'retrieved', 'done'];

export const STAGE_LABEL: Record<QuestStage, string> = {
  notStarted: '未开始 · 去图书馆找陈老师',
  accepted: '已接任务 · 去食堂问小林线索',
  clue: '获得线索 · 去活动室找阿杰取笔记本',
  retrieved: '已取回 · 把笔记本还给陈老师',
  done: '任务完成',
};

export type NpcInteraction = {
  lines: string[];
  action?: { label: string; nextStage: QuestStage };
};

const LINES: Record<CampusNpcId, Record<QuestStage, NpcInteraction>> = {
  chen: {
    notStarted: {
      lines: ['同学，来得正好！我登记用的蓝色笔记本不见了，能帮我找找吗？'],
      action: { label: '领取任务', nextStage: 'accepted' },
    },
    accepted: {
      lines: ['笔记本还没找到。听说小林中午在食堂见过它，去问问她吧。'],
    },
    clue: {
      lines: ['阿杰在活动室帮你收着？太好了，快去取回来吧。'],
    },
    retrieved: {
      lines: ['找到了！辛苦你跑这一趟，这本笔记对我很重要。'],
      action: { label: '交还笔记本', nextStage: 'done' },
    },
    done: {
      lines: ['多亏你帮忙，校园又恢复安静啦。有空常来图书馆坐坐。'],
    },
  },
  lin: {
    notStarted: {
      lines: ['今天食堂有糖醋排骨哦。你要是没事，先去图书馆看看陈老师吧。'],
    },
    accepted: {
      lines: ['蓝色笔记本？中午有人把它落在餐桌上，后来被阿杰拿去活动室了。'],
      action: { label: '追问线索', nextStage: 'clue' },
    },
    clue: {
      lines: ['我说的都告诉你啦，快去活动室找阿杰。'],
    },
    retrieved: {
      lines: ['取回来啦？快给陈老师送去吧，她急着用呢。'],
    },
    done: {
      lines: ['任务完成得漂亮！下次一起吃饭呀。'],
    },
  },
  jie: {
    notStarted: {
      lines: ['活动室晚上有社团排练。你要找东西？先问过陈老师了吗？'],
    },
    accepted: {
      lines: ['我确实捡到过一本蓝色笔记本，但总得先说明来意，我才能交给你。'],
    },
    clue: {
      lines: ['小林让你来的？笔记本我收好了，就在门口桌上，拿去吧。'],
      action: { label: '取回笔记本', nextStage: 'retrieved' },
    },
    retrieved: {
      lines: ['笔记本给你了，替我跟陈老师问好。'],
    },
    done: {
      lines: ['都办妥啦？改天来社团玩呀。'],
    },
  },
};

export function npcInteraction(npc: CampusNpcId, stage: QuestStage): NpcInteraction {
  return LINES[npc][stage];
}

// 只允许通过按钮推进，且按钮只在合法阶段出现，天然防止跳步与重复领取。
export function applyAction(npc: CampusNpcId, stage: QuestStage): QuestStage | null {
  const action = LINES[npc][stage].action;
  return action ? action.nextStage : null;
}

export const QUEST_STORAGE_KEY = 'campus-quest-stage-v1';

export function loadStage(): QuestStage {
  try {
    const saved = localStorage.getItem(QUEST_STORAGE_KEY);
    if (saved && STAGE_ORDER.includes(saved as QuestStage)) {
      return saved as QuestStage;
    }
  } catch {
    // localStorage 不可用时静默回退到新任务。
  }
  return 'notStarted';
}

export function saveStage(stage: QuestStage) {
  try {
    localStorage.setItem(QUEST_STORAGE_KEY, stage);
  } catch {
    // 同上，忽略。
  }
}

// ---- 可选的 AI 对白增强 ----
// 只在关键剧情节点（接任务 / 取回 / 交还）尝试调用，每局预算 3 次；
// 未配置端点、超时（10s）、失败或超出预算时一律回退到固定对白，零 Token 消耗。
// 端点必须是服务端代理（例如 Convex http action 或小 Node 服务），
// API Key 只放在服务端环境变量里，绝不进前端。
export const AI_LINE_BUDGET = 3;
export const AI_LINE_TIMEOUT_MS = 10_000;

let aiCallsUsed = 0;

export function getAiCallsUsed(): number {
  return aiCallsUsed;
}

export function resetAiUsage() {
  aiCallsUsed = 0;
}

export function aiEndpointConfigured(): boolean {
  return !!(import.meta as { env?: Record<string, string> }).env?.VITE_CAMPUS_AI_ENDPOINT;
}

export async function requestAiLine(npc: CampusNpcId, stage: QuestStage): Promise<string | null> {
  const endpoint = (import.meta as { env?: Record<string, string> }).env?.VITE_CAMPUS_AI_ENDPOINT;
  if (!endpoint || aiCallsUsed >= AI_LINE_BUDGET) return null;
  aiCallsUsed++;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_LINE_TIMEOUT_MS);
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ npc, stage, budget: AI_LINE_BUDGET }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = await resp.json();
    if (typeof data.line !== 'string' || !data.line) return null;
    return data.line.slice(0, 120);
  } catch {
    return null;
  }
}
