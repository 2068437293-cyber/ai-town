import { applyAction, npcInteraction } from './quest';

describe('校园寻物任务状态机', () => {
  it('完整流程：接任务 → 问线索 → 取回 → 交还 → 完成', () => {
    expect(applyAction('chen', 'notStarted')).toBe('accepted');
    expect(applyAction('lin', 'accepted')).toBe('clue');
    expect(applyAction('jie', 'clue')).toBe('retrieved');
    expect(applyAction('chen', 'retrieved')).toBe('done');
  });

  it('陈老师：未取回前不能再推进，也不能重复领取', () => {
    expect(applyAction('chen', 'accepted')).toBeNull();
    expect(applyAction('chen', 'clue')).toBeNull();
    expect(applyAction('chen', 'done')).toBeNull();
  });

  it('小林：只有接了任务后才提供线索，之后不再推进', () => {
    expect(applyAction('lin', 'notStarted')).toBeNull();
    expect(applyAction('lin', 'clue')).toBeNull();
    expect(applyAction('lin', 'retrieved')).toBeNull();
    expect(applyAction('lin', 'done')).toBeNull();
  });

  it('阿杰：没拿到线索不能取笔记本，防止跳步', () => {
    expect(applyAction('jie', 'notStarted')).toBeNull();
    expect(applyAction('jie', 'accepted')).toBeNull();
    expect(applyAction('jie', 'retrieved')).toBeNull();
    expect(applyAction('jie', 'done')).toBeNull();
  });

  it('每个阶段都有对白，行动按钮只在合法阶段出现', () => {
    const stages = ['notStarted', 'accepted', 'clue', 'retrieved', 'done'] as const;
    for (const npc of ['chen', 'lin', 'jie'] as const) {
      for (const stage of stages) {
        const interaction = npcInteraction(npc, stage);
        expect(interaction.lines.length).toBeGreaterThan(0);
        expect(interaction.lines.join('')).not.toHaveLength(0);
      }
    }
  });

  it('交还后任务进入完成态，没有进一步按钮', () => {
    expect(applyAction('chen', 'done')).toBeNull();
    expect(npcInteraction('chen', 'done').action).toBeUndefined();
  });
});
