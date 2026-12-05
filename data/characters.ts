import { data as f1SpritesheetData } from './spritesheets/f1';
import { data as f2SpritesheetData } from './spritesheets/f2';
import { data as f3SpritesheetData } from './spritesheets/f3';
import { data as f4SpritesheetData } from './spritesheets/f4';
import { data as f5SpritesheetData } from './spritesheets/f5';
import { data as f6SpritesheetData } from './spritesheets/f6';
import { data as f7SpritesheetData } from './spritesheets/f7';
import { data as f8SpritesheetData } from './spritesheets/f8';

export const Descriptions = [
  {
    name: '陈老师',
    character: 'f4',
    identity: `陈老师是校园图书馆的管理员，温和细心，戴一副圆框眼镜。她负责登记和保管馆内的书籍物品，最近一本蓝色笔记本不见了，她有些着急。她说话客气、条理清楚，喜欢提醒同学按时还书。`,
    plan: '你想找到那本蓝色笔记本，并维持图书馆的秩序。',
  },
  {
    name: '小林',
    character: 'f3',
    identity: `小林是食堂的常客，性格开朗，消息灵通，每天中午都在食堂二楼靠窗的位置吃饭。她喜欢观察来来往往的同学，乐于分享校园里的新鲜事，也知道很多小道消息。`,
    plan: '你想和来食堂的同学聊天，分享今天的新鲜事。',
  },
  {
    name: '阿杰',
    character: 'f7',
    identity: `阿杰是社团活动室的管理员，热心肠，喜欢动手修理东西。他保管着活动室的钥匙和社团物资，捡到失物会先收在门口的桌上等失主来认领。他说话直爽，讲义气。`,
    plan: '你想招呼来活动室的同学，并把捡到的东西物归原主。',
  },
  {
    name: '大壮',
    character: 'f1',
    identity: `大壮是体育系学生，精力充沛，喜欢在校园里跑步。他嗓门大，见到认识的人都会打招呼。他正在准备校运动会的长跑项目。`,
    plan: '你想找人陪自己一起晨跑。',
  },
  {
    name: '小美',
    character: 'f6',
    identity: `小美是美术系学生，随身带着速写本，喜欢坐在池塘边画画。她说话轻声细语，喜欢观察校园里的光影和色彩。`,
    plan: '你想给校园里的风景写生。',
  },
];

export const characters = [
  {
    name: 'f1',
    textureUrl: '/ai-town/assets/32x32folk.png',
    spritesheetData: f1SpritesheetData,
    speed: 0.1,
  },
  {
    name: 'f2',
    textureUrl: '/ai-town/assets/32x32folk.png',
    spritesheetData: f2SpritesheetData,
    speed: 0.1,
  },
  {
    name: 'f3',
    textureUrl: '/ai-town/assets/32x32folk.png',
    spritesheetData: f3SpritesheetData,
    speed: 0.1,
  },
  {
    name: 'f4',
    textureUrl: '/ai-town/assets/32x32folk.png',
    spritesheetData: f4SpritesheetData,
    speed: 0.1,
  },
  {
    name: 'f5',
    textureUrl: '/ai-town/assets/32x32folk.png',
    spritesheetData: f5SpritesheetData,
    speed: 0.1,
  },
  {
    name: 'f6',
    textureUrl: '/ai-town/assets/32x32folk.png',
    spritesheetData: f6SpritesheetData,
    speed: 0.1,
  },
  {
    name: 'f7',
    textureUrl: '/ai-town/assets/32x32folk.png',
    spritesheetData: f7SpritesheetData,
    speed: 0.1,
  },
  {
    name: 'f8',
    textureUrl: '/ai-town/assets/32x32folk.png',
    spritesheetData: f8SpritesheetData,
    speed: 0.1,
  },
];

// Characters move at 0.75 tiles per second.
export const movementSpeed = 0.75;
