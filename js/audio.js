const audioPlayers = {};
const fadeTimers = {};
let audioCtx = null;

function ensurePlayer(soundConfig) {
  if (!audioPlayers[soundConfig.id] && soundConfig.url) {
    const audio = new Audio();
    audio.src = soundConfig.url;
    audio.loop = true;
    audio.preload = 'none'; // 延遲載入，點開播放才下載音檔
    audio.volume = 0;
    audioPlayers[soundConfig.id] = audio;
  }
  return audioPlayers[soundConfig.id];
}

function fadeVolume(soundId, player, targetVolume, durationMs = 350, onComplete = null) {
  if (fadeTimers[soundId]) {
    clearInterval(fadeTimers[soundId]);
    delete fadeTimers[soundId];
  }

  const startVol = player.volume;
  const clampedTarget = Math.max(0, Math.min(1, targetVolume));
  const steps = Math.max(1, Math.round(durationMs / 25));
  const delta = (clampedTarget - startVol) / steps;
  let currentStep = 0;

  fadeTimers[soundId] = setInterval(() => {
    currentStep++;
    if (currentStep >= steps) {
      player.volume = clampedTarget;
      clearInterval(fadeTimers[soundId]);
      delete fadeTimers[soundId];
      if (onComplete) onComplete();
    } else {
      player.volume = Math.max(0, Math.min(1, player.volume + delta));
    }
  }, 25);
}

export function setTrackAudio(soundConfig, shouldPlay, volumePercent, immediate = false) {
  const player = ensurePlayer(soundConfig);
  if (!player) return;

  const targetVol = Math.max(0, Math.min(1, volumePercent / 100));

  if (shouldPlay && targetVol > 0) {
    if (player.paused) {
      player.volume = immediate ? targetVol : 0;
      player.play().catch(err => {
        console.warn(`音訊播放失敗 (${soundConfig.id})：`, err);
      });
    }
    if (immediate) {
      if (fadeTimers[soundConfig.id]) clearInterval(fadeTimers[soundConfig.id]);
      player.volume = targetVol;
    } else {
      fadeVolume(soundConfig.id, player, targetVol, 350);
    }
  } else {
    if (!player.paused) {
      if (immediate) {
        if (fadeTimers[soundConfig.id]) clearInterval(fadeTimers[soundConfig.id]);
        player.volume = 0;
        player.pause();
      } else {
        fadeVolume(soundConfig.id, player, 0, 350, () => {
          player.pause();
        });
      }
    }
  }
}

export function muteAllAudio(sounds) {
  sounds.forEach(s => {
    s.active = false;
    const player = audioPlayers[s.id];
    if (player && !player.paused) {
      fadeVolume(s.id, player, 0, 350, () => player.pause());
    }
  });
}

export function playChimeSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx && AudioContextClass) audioCtx = new AudioContextClass();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;

    // 主頻 528Hz 頌缽音
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, now);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 2.8);

    // 柔和泛音 1056Hz
    const harmonic = audioCtx.createOscillator();
    const hGain = audioCtx.createGain();
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(1056, now);
    hGain.gain.setValueAtTime(0.06, now);
    hGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
    harmonic.connect(hGain);
    hGain.connect(audioCtx.destination);
    harmonic.start(now);
    harmonic.stop(now + 1.8);
  } catch (err) {
    console.warn('無法播放頌缽提示音：', err);
  }
}
