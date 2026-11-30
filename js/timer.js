import { MODE_TEXT } from './data.js';
import { playChimeSound } from './audio.js';

export function createTimerController({ getSettings, onFocusComplete, onStateChange }) {
  const timerState = {
    mode: 'focus',
    totalSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    isRunning: false,
    endTime: null,
    intervalId: null,
    lastRenderedSecond: null
  };

  function getModeMinutes(mode) {
    const settings = getSettings();
    if (mode === 'short') return settings.shortMinutes;
    if (mode === 'long') return settings.longMinutes;
    return settings.focusMinutes;
  }

  function updateTabLabels() {
    const settings = getSettings();
    const map = {
      focus: `專注 ${settings.focusMinutes}m`,
      short: `短休 ${settings.shortMinutes}m`,
      long: `長休 ${settings.longMinutes}m`
    };
    document.querySelectorAll('.timer-tab').forEach(tab => {
      const m = tab.getAttribute('data-mode');
      if (map[m]) tab.textContent = map[m];
    });
  }

  function updateUI() {
    const mins = String(Math.floor(timerState.remainingSeconds / 60)).padStart(2, '0');
    const secs = String(timerState.remainingSeconds % 60).padStart(2, '0');
    const timeStr = `${mins}:${secs}`;
    const cfg = MODE_TEXT[timerState.mode] || MODE_TEXT.focus;

    const displayEl = document.getElementById('timer-display');
    if (displayEl) displayEl.textContent = timeStr;

    document.title = timerState.isRunning
      ? `(${timeStr}) ${cfg.tabTitle} — Nook & Focus`
      : 'Nook & Focus — 深夜書房與專注空間';

    const progressEl = document.getElementById('timer-progress');
    if (progressEl && timerState.totalSeconds > 0) {
      const circumference = 276.46;
      const progress = 1 - timerState.remainingSeconds / timerState.totalSeconds;
      progressEl.style.strokeDashoffset = String(circumference * progress);
    }
  }

  function stopInterval() {
    if (timerState.intervalId) {
      clearInterval(timerState.intervalId);
      timerState.intervalId = null;
    }
  }

  function reset() {
    stopInterval();
    timerState.isRunning = false;
    timerState.endTime = null;
    timerState.totalSeconds = getModeMinutes(timerState.mode) * 60;
    timerState.remainingSeconds = timerState.totalSeconds;
    timerState.lastRenderedSecond = timerState.remainingSeconds;

    const cfg = MODE_TEXT[timerState.mode] || MODE_TEXT.focus;
    const statusEl = document.getElementById('timer-status');
    const btn = document.getElementById('btn-timer-toggle');
    if (statusEl) statusEl.textContent = cfg.readyStatus;
    if (btn) btn.innerHTML = `<span>${cfg.startBtn}</span>`;

    updateTabLabels();
    updateUI();
  }

  function switchMode(newMode) {
    timerState.mode = newMode;
    document.querySelectorAll('.timer-tab').forEach(t => {
      const active = t.getAttribute('data-mode') === newMode;
      t.classList.toggle('active', active);
      t.classList.toggle('bg-nook-card', active);
      t.classList.toggle('text-nook-accent', active);
      t.classList.toggle('font-medium', active);
      t.classList.toggle('shadow-sm', active);
      t.classList.toggle('text-nook-muted', !active);
    });
    reset();
    if (onStateChange) onStateChange({ event: 'mode-switch', mode: newMode });
  }

  function handleComplete() {
    stopInterval();
    timerState.isRunning = false;
    timerState.endTime = null;
    playChimeSound();

    const cfg = MODE_TEXT[timerState.mode] || MODE_TEXT.focus;
    const statusEl = document.getElementById('timer-status');
    const btn = document.getElementById('btn-timer-toggle');
    if (statusEl) statusEl.textContent = cfg.doneStatus;
    if (btn) btn.innerHTML = `<span>${cfg.startBtn}</span>`;

    const completedMode = timerState.mode;
    const addedMins = Math.max(1, Math.round(timerState.totalSeconds / 60));

    timerState.remainingSeconds = timerState.totalSeconds;
    updateUI();

    if (onFocusComplete) {
      onFocusComplete({ mode: completedMode, addedMins });
    }
  }

  function toggle() {
    const btn = document.getElementById('btn-timer-toggle');
    const statusEl = document.getElementById('timer-status');
    const cfg = MODE_TEXT[timerState.mode] || MODE_TEXT.focus;

    if (timerState.isRunning) {
      // 暫停：計算精確剩餘秒數
      stopInterval();
      timerState.remainingSeconds = Math.max(0, Math.ceil((timerState.endTime - Date.now()) / 1000));
      timerState.isRunning = false;
      timerState.endTime = null;
      if (statusEl) statusEl.textContent = '已暫停（點擊繼續）';
      if (btn) btn.innerHTML = '<span>▶ 繼續計時</span>';
      updateUI();
      if (onStateChange) onStateChange({ event: 'pause', mode: timerState.mode });
      return;
    }

    // 開始：使用時間戳防漂移
    timerState.isRunning = true;
    timerState.endTime = Date.now() + timerState.remainingSeconds * 1000;
    timerState.lastRenderedSecond = timerState.remainingSeconds;
    if (statusEl) statusEl.textContent = cfg.runningStatus;
    if (btn) btn.innerHTML = '<span>⏸ 暫停</span>';
    updateUI();

    if (onStateChange) onStateChange({ event: 'start', mode: timerState.mode });

    timerState.intervalId = setInterval(() => {
      const left = Math.max(0, Math.ceil((timerState.endTime - Date.now()) / 1000));
      if (left !== timerState.lastRenderedSecond) {
        timerState.remainingSeconds = left;
        timerState.lastRenderedSecond = left;
        updateUI();
      }
      if (left <= 0) {
        handleComplete();
      }
    }, 250);
  }

  return {
    reset,
    toggle,
    switchMode,
    updateTabLabels,
    getState: () => ({ ...timerState })
  };
}
