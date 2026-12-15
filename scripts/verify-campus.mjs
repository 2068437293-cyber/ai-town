// 校园 3D 规则模式端到端验证：真实浏览器（系统 Chrome/Edge）执行。
// 用法：npm run dev:frontend 之后执行 node scripts/verify-campus.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHROME_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = CHROME_PATHS.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error('FAIL: 未找到 Chrome/Edge，请确认浏览器已安装');
  process.exit(1);
}

const BASE = process.env.CAMPUS_URL ?? 'http://localhost:5173/ai-town';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const consoleErrors = [];
page.on('console', (msg) => msg.type() === 'error' && consoleErrors.push(msg.text()));

await page.goto(BASE, { waitUntil: 'networkidle2', timeout: 30000 });
await page.waitForSelector('.c3d-world', { timeout: 15000 });
await page.evaluate(() => localStorage.removeItem('campus-quest-stage-v1'));
await page.reload({ waitUntil: 'networkidle2' });
await page.waitForSelector('.c3d-world', { timeout: 15000 });
await wait(800);

fs.mkdirSync(path.join(HERE, 'verify-shots'), { recursive: true });
const shot = (name) => page.screenshot({ path: path.join(HERE, 'verify-shots', `${name}.png`) });
await shot('1-first-load');

// 1. 首屏：三栋建筑标牌 + 三个 NPC + 演示角色
const scene = await page.evaluate(() => {
  const signs = [...document.querySelectorAll('.c3d-roofsign')].map((el) => el.textContent);
  const markers = [...document.querySelectorAll('.c3d-person-label')].map((el) => el.textContent);
  const mode = document.querySelector('.c3d-mode')?.textContent ?? '';
  return { signs, markers, mode };
});
check('三栋建筑中文标牌', ['图书馆', '食堂', '社团活动室'].every((s) => scene.signs.includes(s)), scene.signs.join('/'));
check('三位 NPC 在场', ['陈老师', '小林', '阿杰'].every((n) => scene.markers.some((m) => m.includes(n))));
check('规则模式标识', scene.mode.includes('规则模式'), scene.mode);

const clickNpc = async (name) => {
  const clicked = await page.evaluate((n) => {
    const target = [...document.querySelectorAll('.c3d-marker')].find((m) => m.textContent.includes(n));
    if (!target) return false;
    target.click();
    return true;
  }, name);
  await wait(300);
  return clicked;
};
const questStage = () => page.$eval('.c3d-quest-chip span', (el) => el.textContent);
const clickAction = async (label) => {
  const clicked = await page.evaluate((l) => {
    const btn = [...document.querySelectorAll('.c3d-actions button')].find((b) => b.textContent === l);
    if (!btn) return false;
    btn.click();
    return true;
  }, label);
  await wait(300);
  return clicked;
};

// 2. 任务全流程：接任务 → 问线索 → 取回笔记本 → 交还 → 完成
check('点击陈老师打开对白', await clickNpc('陈老师'));
check('对白文本包含陈老师', await page.evaluate(() => (document.querySelector('.c3d-say')?.textContent ?? '').includes('陈老师')));
check('领取任务按钮可用', await clickAction('领取任务'));
check('任务推进到「已接任务」', (await questStage()).includes('已接任务'), await questStage());

check('点击小林追问线索', await clickNpc('小林'));
check('追问线索按钮可用', await clickAction('追问线索'));
check('任务推进到「获得线索」', (await questStage()).includes('获得线索'), await questStage());

check('点击阿杰取回笔记本', await clickNpc('阿杰'));
check('取回笔记本按钮可用', await clickAction('取回笔记本'));

check('回到陈老师交还笔记本', await clickNpc('陈老师'));
check('交还笔记本按钮可用', await clickAction('交还笔记本'));
check('任务完成', (await questStage()).includes('任务完成'), await questStage());
await shot('2-quest-done');

// 3. 跳步验证：直接存档到 clue 阶段，跳过陈老师也能从阿杰处推进（流程合法）
await page.evaluate(() => localStorage.setItem('campus-quest-stage-v1', 'clue'));
await page.reload({ waitUntil: 'networkidle2' });
await page.waitForSelector('.c3d-world', { timeout: 15000 });
await wait(500);
check('存档恢复为线索阶段', (await questStage()).includes('去活动室找阿杰'), await questStage());
await clickNpc('阿杰');
const hasTakeAction = await page.evaluate(() =>
  [...document.querySelectorAll('.c3d-actions button')].some((b) => b.textContent === '取回笔记本'));
check('线索阶段阿杰可交出笔记本', hasTakeAction);
// 非法状态验证：notStarted 阶段阿杰不应有行动按钮
await page.evaluate(() => localStorage.setItem('campus-quest-stage-v1', 'notStarted'));
await page.reload({ waitUntil: 'networkidle2' });
await page.waitForSelector('.c3d-world', { timeout: 15000 });
await wait(500);
await clickNpc('阿杰');
const noEarlyAction = await page.evaluate(() =>
  ![...document.querySelectorAll('.c3d-actions button')].some((b) => b.textContent === '取回笔记本'));
check('未接任务时阿杰不给笔记本（防跳步）', noEarlyAction);
await page.evaluate(() => localStorage.removeItem('campus-quest-stage-v1'));
await page.reload({ waitUntil: 'networkidle2' });
await page.waitForSelector('.c3d-world', { timeout: 15000 });
await wait(500);

// 4. 相机控制：拖拽旋转 / 滚轮缩放 / 左转右转 / 重置
const getTransform = () => page.$eval('.c3d-world', (el) => el.style.transform);
const before = await getTransform();
await page.mouse.move(640, 400);
await page.mouse.down();
await page.mouse.move(740, 440, { steps: 6 });
await page.mouse.up();
const afterDrag = await getTransform();
check('拖拽旋转改变视角', before !== afterDrag, `${before} -> ${afterDrag}`);

await page.mouse.move(640, 400);
await page.mouse.wheel({ deltaY: -400 });
await wait(200);
const afterZoom = await getTransform();
check('滚轮缩放生效', afterDrag !== afterZoom);

const clickControl = async (label) => {
  const clicked = await page.evaluate((l) => {
    const btn = [...document.querySelectorAll('.c3d-controls button')].find((b) => b.textContent === l);
    if (!btn) return false;
    btn.click();
    return true;
  }, label);
  await wait(200);
  return clicked;
};
check('左转按钮可用', await clickControl('左转'));
check('右转按钮可用', await clickControl('右转'));
await shot('3-rotated');
check('重置视角按钮可用', await clickControl('重置视角'));
const reset = await getTransform();
check('重置后与初始视角一致', reset === before, `${before} -> ${reset}`);
await shot('4-reset');

// 5. 演示角色移动（原版 A* 寻路）：出现走路动画类
await wait(4000);
const moving = await page.evaluate(() => document.querySelectorAll('.c3d-walk').length > 0);
check('演示角色正在走动（原版寻路）', moving);

// 6. 控制台无应用错误
check('控制台无应用错误', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n结果：${results.length - failed.length}/${results.length} 项通过`);
if (failed.length) {
  console.log('未通过：' + failed.map((f) => f.name).join('、'));
  process.exit(1);
}
