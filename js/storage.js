import {
  STORAGE_KEY,
  DEFAULT_SOUNDS,
  SEED_BOOKS,
  SEED_TODOS,
  DEFAULT_SETTINGS
} from './data.js';

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createInitialData() {
  return {
    version: 2,
    settings: { ...DEFAULT_SETTINGS },
    focusHistory: {},
    sounds: DEFAULT_SOUNDS.map(s => ({ ...s, active: false })),
    todos: structuredClone(SEED_TODOS),
    books: structuredClone(SEED_BOOKS)
  };
}

export function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialData();
      saveData(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);

    // 合併預設值，確保欄位完整
    const sounds = DEFAULT_SOUNDS.map(def => {
      const saved = Array.isArray(parsed.sounds)
        ? parsed.sounds.find(s => s.id === def.id)
        : null;
      return {
        ...def,
        volume: saved && typeof saved.volume === 'number' ? saved.volume : def.volume,
        active: false // 重整後預設不自動播放，避免瀏覽器阻擋自動播放
      };
    });

    const books = Array.isArray(parsed.books)
      ? parsed.books.map(b => ({
          ...b,
          focusMinutes: typeof b.focusMinutes === 'number' ? b.focusMinutes : 0,
          notes: Array.isArray(b.notes) ? b.notes : [],
          updatedAt: typeof b.updatedAt === 'number' ? b.updatedAt : Date.now()
        }))
      : [];

    return {
      version: 2,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      focusHistory: parsed.focusHistory && typeof parsed.focusHistory === 'object' ? parsed.focusHistory : {},
      sounds,
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      books
    };
  } catch (err) {
    console.warn('讀取 localStorage 失敗，使用預設資料：', err);
    return createInitialData();
  }
}

export function saveData(data) {
  try {
    const payload = {
      version: 2,
      settings: data.settings,
      focusHistory: data.focusHistory,
      sounds: data.sounds.map(s => ({ id: s.id, volume: s.volume })),
      todos: data.todos,
      books: data.books
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.warn('儲存 localStorage 失敗：', err);
  }
}

export function addFocusMinutes(data, minutes) {
  const today = getTodayKey();
  data.focusHistory[today] = (data.focusHistory[today] || 0) + minutes;
  saveData(data);
}

export function getTodayFocusMinutes(data) {
  return data.focusHistory[getTodayKey()] || 0;
}

export function getLast7DaysHistory(data) {
  const result = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = getTodayKey(d);
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    result.push({
      key,
      label,
      minutes: data.focusHistory[key] || 0,
      isToday: i === 0
    });
  }
  return result;
}

export function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupJSON(data) {
  const json = JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: data.settings,
      focusHistory: data.focusHistory,
      todos: data.todos,
      books: data.books
    },
    null,
    2
  );
  downloadFile(`nook-focus-backup-${getTodayKey()}.json`, json, 'application/json');
}

export function bookToMarkdown(book) {
  const statusMap = { read: '已讀完', reading: '閱讀中', wishlist: '想看清單' };
  const lines = [
    `# ${book.title}`,
    '',
    `- **作者**：${book.author}`,
    `- **閱讀狀態**：${statusMap[book.status] || book.status}`,
    `- **累計專注時長**：${book.focusMinutes || 0} 分鐘`,
    '',
    '## 書籍簡介與總心得',
    book.note || '（尚未撰寫）',
    ''
  ];

  if (Array.isArray(book.notes) && book.notes.length > 0) {
    lines.push('## 閱讀札記與摘錄', '');
    book.notes.forEach(n => {
      lines.push(`- **${n.createdAt}**：${n.text}`);
    });
    lines.push('');
  }
  return lines.join('\n');
}

export function exportAllBooksMarkdown(books) {
  const header = `# Nook & Focus 閱讀筆記匯出 (${getTodayKey()})\n\n---\n\n`;
  const body = books.map(bookToMarkdown).join('\n---\n\n');
  downloadFile(`nook-focus-bookshelf-${getTodayKey()}.md`, header + body, 'text/markdown;charset=utf-8');
}
