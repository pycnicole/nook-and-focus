import { SOUND_PRESETS, SEED_BOOKS, SEED_TODOS } from './data.js';
import {
  loadData,
  saveData,
  addFocusMinutes,
  getTodayFocusMinutes,
  getLast7DaysHistory,
  exportBackupJSON,
  exportAllBooksMarkdown
} from './storage.js';
import { setTrackAudio, muteAllAudio } from './audio.js';
import { createTimerController } from './timer.js';
import { createBookshelfController } from './bookshelf.js';

let appData = loadData();
let activePresetId = null;
let pendingReflectionBookId = null;

function refreshIcons() {
  if (typeof window.lucide !== 'undefined' && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function save() {
  saveData(appData);
}

// ================= 頁首統計與近 7 天圖表 =================
function updateFocusStatsUI() {
  const el = document.getElementById('focus-stats');
  if (el) el.textContent = `${getTodayFocusMinutes(appData)} mins`;
}

function render7DayStatsModal() {
  const history = getLast7DaysHistory(appData);
  const weekTotal = history.reduce((sum, d) => sum + d.minutes, 0);
  const todayMins = history[history.length - 1]?.minutes || 0;
  const maxMins = Math.max(25, ...history.map(d => d.minutes));

  document.getElementById('stats-week-total').textContent = String(weekTotal);
  document.getElementById('stats-today-total').textContent = String(todayMins);

  const chartEl = document.getElementById('stats-chart');
  if (!chartEl) return;

  chartEl.innerHTML = history
    .map(item => {
      const heightPct = item.minutes > 0 ? Math.max(8, Math.round((item.minutes / maxMins) * 100)) : 3;
      const barColor = item.isToday ? 'bg-nook-accent' : 'bg-nook-accent/45';
      const labelColor = item.isToday ? 'text-nook-accent font-medium' : 'text-nook-muted';
      return `<div class="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
        <span class="text-[10px] text-nook-muted">${item.minutes > 0 ? item.minutes : ''}</span>
        <div class="w-full max-w-[26px] flex-1 flex items-end">
          <div class="w-full rounded-t-md ${barColor} transition-all duration-300" style="height: ${heightPct}%" title="${item.key}：${item.minutes} 分鐘"></div>
        </div>
        <span class="text-[10px] ${labelColor}">${item.label}</span>
      </div>`;
    })
    .join('');
}

// ================= 專注綁定選單與復盤提示 =================
function renderSessionBindingOptions() {
  const select = document.getElementById('session-binding');
  if (!select) return;
  const currentVal = select.value;

  const readingBooks = appData.books.filter(b => b.status === 'reading');
  const openTodos = appData.todos.filter(t => !t.completed);

  let html = `<option value="">自由專注（不綁定項目）</option>`;

  if (readingBooks.length > 0) {
    html += `<optgroup label="閱讀中的書籍">`;
    readingBooks.forEach(b => {
      html += `<option value="book:${b.id}">📖 ${escapeHtml(b.title)}</option>`;
    });
    html += `</optgroup>`;
  }

  if (openTodos.length > 0) {
    html += `<optgroup label="未完成待辦">`;
    openTodos.forEach(t => {
      const label = t.text.length > 22 ? t.text.slice(0, 22) + '…' : t.text;
      html += `<option value="todo:${t.id}">✓ ${escapeHtml(label)}</option>`;
    });
    html += `</optgroup>`;
  }

  select.innerHTML = html;
  if ([...select.options].some(o => o.value === currentVal)) {
    select.value = currentVal;
  }
}

function showReflectionBanner(book, addedMins) {
  pendingReflectionBookId = book.id;
  document.getElementById('reflection-mins').textContent = String(addedMins);
  document.getElementById('reflection-book-title').textContent = book.title;
  document.getElementById('reflection-input').value = '';
  document.getElementById('reflection-banner')?.classList.remove('hidden');
}

function hideReflectionBanner() {
  pendingReflectionBookId = null;
  document.getElementById('reflection-banner')?.classList.add('hidden');
}

// ================= 環境白噪音與情境預設 =================
function renderSoundPresets() {
  const container = document.getElementById('sound-presets');
  if (!container) return;

  container.innerHTML = SOUND_PRESETS.map(preset => {
    const isActive = activePresetId === preset.id;
    const cls = isActive
      ? 'bg-nook-accent/20 border-nook-accent text-nook-accent'
      : 'bg-nook-bg border-nook-border text-nook-muted hover:text-nook-text';
    return `<button type="button" data-preset="${preset.id}" class="text-[11px] px-2.5 py-1 rounded-full border transition cursor-pointer ${cls}">${preset.name}</button>`;
  }).join('');

  container.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const presetId = btn.getAttribute('data-preset');
      const preset = SOUND_PRESETS.find(p => p.id === presetId);
      if (!preset) return;

      activePresetId = preset.id;
      appData.sounds.forEach(s => {
        const vol = preset.mix[s.id] ?? 0;
        s.volume = vol > 0 ? vol : s.volume;
        s.active = vol > 0;
        setTrackAudio(s, s.active, s.active ? s.volume : 0);
      });
      save();
      renderSoundPresets();
      renderSoundMixer();
    });
  });
}

function renderSoundMixer() {
  const container = document.getElementById('sound-mixer-list');
  if (!container) return;

  container.innerHTML = appData.sounds
    .map(sound => {
      const btnClass = sound.active
        ? 'bg-nook-accent/20 border-nook-accent text-nook-accent shadow-sm'
        : 'bg-nook-bg border-nook-border text-nook-muted hover:text-nook-text';
      const nameClass = sound.active ? 'text-nook-text font-medium' : 'text-nook-muted';
      const volText = sound.active ? `${sound.volume}%` : '點擊開啟';

      return `<div class="flex items-center gap-3.5">
        <button type="button" data-sound-toggle="${sound.id}" class="w-9 h-9 rounded-xl flex items-center justify-center border transition cursor-pointer ${btnClass}" title="點擊播放/暫停">
          <span>${sound.emoji}</span>
        </button>
        <div class="flex-1">
          <div class="flex justify-between text-xs mb-1.5">
            <span class="${nameClass}">${sound.name}</span>
            <span id="vol-label-${sound.id}" class="text-nook-muted">${volText}</span>
          </div>
          <input type="range" data-sound-slider="${sound.id}" min="0" max="100" value="${sound.volume}" class="volume-slider">
        </div>
      </div>`;
    })
    .join('');

  container.querySelectorAll('[data-sound-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-sound-toggle');
      const target = appData.sounds.find(s => s.id === id);
      if (!target) return;
      activePresetId = null;
      target.active = !target.active;
      if (target.active && target.volume === 0) target.volume = 50;
      setTrackAudio(target, target.active, target.volume);
      save();
      renderSoundPresets();
      renderSoundMixer();
    });
  });

  container.querySelectorAll('[data-sound-slider]').forEach(slider => {
    slider.addEventListener('input', e => {
      const id = slider.getAttribute('data-sound-slider');
      const val = parseInt(e.target.value, 10);
      const target = appData.sounds.find(s => s.id === id);
      if (!target) return;

      activePresetId = null;
      target.volume = val;
      target.active = val > 0;
      const label = document.getElementById(`vol-label-${id}`);
      if (label) label.textContent = target.active ? `${val}%` : '點擊開啟';
      setTrackAudio(target, target.active, target.volume, true);
    });

    slider.addEventListener('change', () => {
      save();
      renderSoundPresets();
      renderSoundMixer();
    });
  });
}

// ================= 待辦清單 =================
function renderTodos() {
  const listEl = document.getElementById('todo-list');
  const counterEl = document.getElementById('todo-counter');
  if (!listEl || !counterEl) return;

  const completedCount = appData.todos.filter(t => t.completed).length;
  counterEl.textContent = `${completedCount} / ${appData.todos.length} 完成`;

  if (appData.todos.length === 0) {
    listEl.innerHTML = `<li class="text-center text-xs text-nook-muted py-6">今天還沒有待辦事項，寫下一個小目標吧！</li>`;
    renderSessionBindingOptions();
    return;
  }

  listEl.innerHTML = appData.todos
    .map(todo => {
      const checkedAttr = todo.completed ? 'checked' : '';
      const textClass = todo.completed ? 'line-through text-nook-muted' : 'text-nook-text';
      return `<li class="flex items-center justify-between gap-3 bg-nook-bg px-4 py-3 rounded-xl border border-nook-border group transition">
        <label class="flex items-center gap-3 cursor-pointer flex-1">
          <input type="checkbox" data-todo-check="${todo.id}" ${checkedAttr} class="w-4 h-4 accent-[#D4A373] rounded cursor-pointer">
          <span class="text-sm ${textClass}">${escapeHtml(todo.text)}</span>
        </label>
        <button type="button" data-todo-del="${todo.id}" class="text-xs text-nook-muted hover:text-red-400 opacity-70 group-hover:opacity-100 transition cursor-pointer px-1" title="刪除">✕</button>
      </li>`;
    })
    .join('');

  listEl.querySelectorAll('[data-todo-check]').forEach(chk => {
    chk.addEventListener('change', () => {
      const id = Number(chk.getAttribute('data-todo-check'));
      const todo = appData.todos.find(t => t.id === id);
      if (todo) {
        todo.completed = !todo.completed;
        save();
        renderTodos();
      }
    });
  });

  listEl.querySelectorAll('[data-todo-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-todo-del'));
      appData.todos = appData.todos.filter(t => t.id !== id);
      save();
      renderTodos();
    });
  });

  renderSessionBindingOptions();
}

// ================= 控制器初始化 =================
const bookshelf = createBookshelfController({
  getData: () => appData,
  save,
  onBooksChanged: renderSessionBindingOptions,
  refreshIcons
});

const timer = createTimerController({
  getSettings: () => appData.settings,
  onStateChange: ({ event, mode }) => {
    if (!appData.settings.autoDoor) return;
    if (event === 'start' && mode === 'focus') {
      bookshelf.setDoorClosed(true);
    } else if (event === 'mode-switch' && (mode === 'short' || mode === 'long')) {
      bookshelf.setDoorClosed(false);
    }
  },
  onFocusComplete: ({ mode, addedMins }) => {
    if (mode === 'focus') {
      addFocusMinutes(appData, addedMins);
      updateFocusStatsUI();

      // 若有開啟自動開關門，專注結束後溫柔推開書櫃門
      if (appData.settings.autoDoor) {
        bookshelf.setDoorClosed(false);
      }

      // 檢查是否有綁定書籍
      const binding = document.getElementById('session-binding')?.value || '';
      if (binding.startsWith('book:')) {
        const bookId = binding.slice(5);
        const book = appData.books.find(b => b.id === bookId);
        if (book) {
          book.focusMinutes = (book.focusMinutes || 0) + addedMins;
          book.updatedAt = Date.now();
          save();
          bookshelf.render();
          showReflectionBanner(book, addedMins);
        }
      }
    }
  }
});

// ================= 通用視窗控制 =================
function toggleModal(id, show) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle('hidden', !show);
  el.classList.toggle('flex', show);
}

function closeAllModals() {
  bookshelf.closeModals();
  toggleModal('stats-modal', false);
  toggleModal('settings-modal', false);
}

// ================= 初始化與事件綁定 =================
document.addEventListener('DOMContentLoaded', () => {
  const dateEl = document.getElementById('current-date');
  if (dateEl) {
    const d = new Date();
    dateEl.textContent = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }

  // 同步設定 UI
  const autoDoorChk = document.getElementById('chk-auto-door');
  if (autoDoorChk) autoDoorChk.checked = appData.settings.autoDoor;
  document.getElementById('cfg-focus').value = appData.settings.focusMinutes;
  document.getElementById('cfg-short').value = appData.settings.shortMinutes;
  document.getElementById('cfg-long').value = appData.settings.longMinutes;

  updateFocusStatsUI();
  timer.reset();
  renderSoundPresets();
  renderSoundMixer();
  renderTodos();
  bookshelf.render();
  bookshelf.updateDoorUI();
  bookshelf.bindEvents();
  refreshIcons();

  // 番茄鐘控制
  document.getElementById('btn-timer-toggle')?.addEventListener('click', () => timer.toggle());
  document.getElementById('btn-timer-reset')?.addEventListener('click', () => timer.reset());
  document.querySelectorAll('.timer-tab').forEach(tab => {
    tab.addEventListener('click', () => timer.switchMode(tab.getAttribute('data-mode')));
  });

  // 自訂時長面板
  document.getElementById('btn-timer-config')?.addEventListener('click', () => {
    document.getElementById('timer-config-panel')?.classList.toggle('hidden');
  });
  document.getElementById('btn-save-timer-cfg')?.addEventListener('click', () => {
    const f = Math.max(1, Math.min(120, parseInt(document.getElementById('cfg-focus').value, 10) || 25));
    const s = Math.max(1, Math.min(60, parseInt(document.getElementById('cfg-short').value, 10) || 5));
    const l = Math.max(1, Math.min(90, parseInt(document.getElementById('cfg-long').value, 10) || 15));
    appData.settings.focusMinutes = f;
    appData.settings.shortMinutes = s;
    appData.settings.longMinutes = l;
    save();
    timer.reset();
    document.getElementById('timer-config-panel')?.classList.add('hidden');
  });

  // 自動開關書櫃門設定
  autoDoorChk?.addEventListener('change', e => {
    appData.settings.autoDoor = e.target.checked;
    save();
  });

  // 復盤快速筆記
  document.getElementById('btn-reflection-close')?.addEventListener('click', hideReflectionBanner);
  document.getElementById('reflection-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const input = document.getElementById('reflection-input');
    if (pendingReflectionBookId && bookshelf.appendNoteToBook(pendingReflectionBookId, input.value)) {
      bookshelf.render();
      hideReflectionBanner();
    }
  });

  // 全部靜音
  document.getElementById('btn-mute-all')?.addEventListener('click', () => {
    activePresetId = null;
    muteAllAudio(appData.sounds);
    renderSoundPresets();
    renderSoundMixer();
  });

  // 待辦新增
  document.getElementById('todo-form')?.addEventListener('submit', e => {
    e.preventDefault();
    const input = document.getElementById('todo-input');
    const text = input.value.trim();
    if (!text) return;
    appData.todos.unshift({ id: Date.now(), text, completed: false });
    input.value = '';
    save();
    renderTodos();
  });

  // 近 7 天統計 Modal
  document.getElementById('btn-open-stats')?.addEventListener('click', () => {
    render7DayStatsModal();
    toggleModal('stats-modal', true);
  });
  document.getElementById('btn-close-stats')?.addEventListener('click', () => toggleModal('stats-modal', false));
  document.getElementById('stats-modal')?.addEventListener('click', e => {
    if (e.target.id === 'stats-modal') toggleModal('stats-modal', false);
  });

  // 設定與備份 Modal
  document.getElementById('btn-open-settings')?.addEventListener('click', () => toggleModal('settings-modal', true));
  document.getElementById('btn-close-settings')?.addEventListener('click', () => toggleModal('settings-modal', false));
  document.getElementById('settings-modal')?.addEventListener('click', e => {
    if (e.target.id === 'settings-modal') toggleModal('settings-modal', false);
  });

  document.getElementById('btn-export-json')?.addEventListener('click', () => exportBackupJSON(appData));
  document.getElementById('btn-export-all-md')?.addEventListener('click', () => exportAllBooksMarkdown(appData.books));

  const importInput = document.getElementById('input-import-json');
  document.getElementById('btn-import-json')?.addEventListener('click', () => importInput?.click());
  importInput?.addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));
        if (!Array.isArray(imported.books) || !Array.isArray(imported.todos)) {
          alert('備份檔格式不正確，請選擇由 Nook & Focus 匯出的 JSON 檔案。');
          return;
        }
        appData.books = imported.books;
        appData.todos = imported.todos;
        if (imported.focusHistory) appData.focusHistory = imported.focusHistory;
        if (imported.settings) appData.settings = { ...appData.settings, ...imported.settings };
        save();
        updateFocusStatsUI();
        timer.reset();
        renderTodos();
        bookshelf.render();
        bookshelf.updateDoorUI();
        toggleModal('settings-modal', false);
      } catch {
        alert('讀取 JSON 檔案失敗，請確認檔案內容是否完整。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('btn-clear-data')?.addEventListener('click', () => {
    if (!confirm('確定要清空目前的書架與待辦事項嗎？')) return;
    appData.books = [];
    appData.todos = [];
    save();
    renderTodos();
    bookshelf.render();
    toggleModal('settings-modal', false);
  });

  document.getElementById('btn-restore-seed')?.addEventListener('click', () => {
    appData.books = structuredClone(SEED_BOOKS);
    appData.todos = structuredClone(SEED_TODOS);
    save();
    renderTodos();
    bookshelf.render();
    toggleModal('settings-modal', false);
  });

  // 全域鍵盤快捷鍵
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeAllModals();
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) {
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      timer.toggle();
    } else if (e.key.toLowerCase() === 'm') {
      activePresetId = null;
      muteAllAudio(appData.sounds);
      renderSoundPresets();
      renderSoundMixer();
    } else if (e.key.toLowerCase() === 'd') {
      bookshelf.toggleDoor();
    }
  });
});
