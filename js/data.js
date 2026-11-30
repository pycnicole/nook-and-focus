export const STORAGE_KEY = 'nook_focus_v2';

export const MODE_TEXT = {
  focus: {
    readyStatus: '準備開始專注',
    runningStatus: '沉浸專注中...',
    startBtn: '▶ 開始專注',
    doneStatus: '已完成一輪專注',
    tabTitle: '專注中'
  },
  short: {
    readyStatus: '準備短暫休息',
    runningStatus: '短暫休息放鬆中...',
    startBtn: '▶ 開始短休',
    doneStatus: '短休結束，準備繼續吧',
    tabTitle: '短休中'
  },
  long: {
    readyStatus: '準備長假充電',
    runningStatus: '深度休息充電中...',
    startBtn: '▶ 開始長休',
    doneStatus: '長休結束，精神飽滿',
    tabTitle: '長休中'
  }
};

export const DEFAULT_SOUNDS = [
  { id: 'rain', name: '窗外微雨', emoji: '🌧️', volume: 60, active: false, url: './assets/audio/rain.mp3' },
  { id: 'fire', name: '壁爐柴火', emoji: '🔥', volume: 50, active: false, url: './assets/audio/fire.mp3' },
  { id: 'cafe', name: '深夜咖啡館', emoji: '☕', volume: 40, active: false, url: './assets/audio/cafe.mp3' },
  { id: 'pages', name: '翻書與書寫', emoji: '📖', volume: 45, active: false, url: './assets/audio/pages.mp3' }
];

export const SOUND_PRESETS = [
  {
    id: 'rainy-night',
    name: '雨夜獨讀',
    mix: { rain: 65, pages: 25, fire: 0, cafe: 0 }
  },
  {
    id: 'winter-hearth',
    name: '冬夜壁爐',
    mix: { fire: 70, rain: 20, pages: 0, cafe: 0 }
  },
  {
    id: 'late-cafe',
    name: '深夜咖啡館',
    mix: { cafe: 55, pages: 25, rain: 0, fire: 0 }
  }
];

export const SEED_TODOS = [
  { id: 1001, text: '完成一輪 25 分鐘深度專注', completed: false },
  { id: 1002, text: '休息時推開書櫃，讀 10 頁書並記下一句摘錄', completed: false }
];

export const SEED_BOOKS = [
  {
    id: 'seed_1',
    title: '流浪者之歌',
    author: '赫曼·赫塞',
    status: 'reading',
    color: '#2C4A52',
    height: '150px',
    width: '38px',
    note: '關於尋找自我與傾聽河水的平靜之書，適合在雨夜慢慢讀。',
    focusMinutes: 50,
    notes: [
      { id: 'n_1', text: '知識可以傳授，但智慧不能。人可以發現智慧，活出智慧。', createdAt: '2026-11-28' }
    ],
    updatedAt: 1732800000000
  },
  {
    id: 'seed_2',
    title: '活著',
    author: '余華',
    status: 'read',
    color: '#6E352C',
    height: '142px',
    width: '40px',
    note: '在苦難之中看見人性的韌性，文字克制卻極具重量。',
    focusMinutes: 125,
    notes: [
      { id: 'n_2', text: '人是為了活著本身而活著的，而不是為了活著之外的任何事物所活著。', createdAt: '2026-11-20' }
    ],
    updatedAt: 1732100000000
  },
  {
    id: 'seed_3',
    title: '徬徨少年時',
    author: '赫曼·赫塞',
    status: 'read',
    color: '#3D3B54',
    height: '148px',
    width: '36px',
    note: '破殼而出的成長寓言，每一次重讀都有不同的共鳴。',
    focusMinutes: 75,
    notes: [],
    updatedAt: 1731500000000
  },
  {
    id: 'seed_4',
    title: '深度工作力',
    author: '卡爾·紐波特',
    status: 'wishlist',
    color: '#4A5D4E',
    height: '154px',
    width: '42px',
    note: '想了解如何在碎片化時代建立穩定的深度專注系統。',
    focusMinutes: 0,
    notes: [],
    updatedAt: 1731000000000
  }
];

export const DEFAULT_SETTINGS = {
  focusMinutes: 25,
  shortMinutes: 5,
  longMinutes: 15,
  autoDoor: true,
  isDoorClosed: true
};
