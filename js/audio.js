/**
 * Web Audio API synthesizer for arcade SFX and cheerful cafeteria BGM.
 * Works 100% offline with zero external audio file dependencies.
 */
window.AudioManager = (function () {
  let ctx = null;
  let bgmTimer = null;
  let bgmStep = 0;

  let settings = window.StorageManager
    ? window.StorageManager.getAudioSettings()
    : { muted: false, bgmVolume: 0.55, sfxVolume: 0.8 };

  // Cheerful C-major pentatonic arcade melody (frequencies in Hz)
  const MELODY = [
    523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 523.25,
    587.33, 698.46, 880.0, 783.99, 659.25, 587.33, 523.25, 0,
  ];

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, type = 'sine', volume = 0.2, slideTo = null, delay = 0) {
    if (settings.muted || settings.sfxVolume <= 0) return;
    const ac = ensureContext();
    if (!ac || freq <= 0) return;

    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }

    const effectiveVol = Math.max(0.001, volume * settings.sfxVolume);
    gain.gain.setValueAtTime(effectiveVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playClick() {
    playTone(620, 0.06, 'triangle', 0.16, 820);
  }

  function playCatchGood() {
    playTone(587.33, 0.08, 'triangle', 0.22, 880);
    playTone(880, 0.11, 'sine', 0.18, 1046.5, 0.05);
  }

  function playCatchBad() {
    playTone(210, 0.18, 'sawtooth', 0.2, 95);
    playTone(150, 0.2, 'square', 0.14, 70, 0.06);
  }

  function playLoseLife() {
    playTone(340, 0.14, 'sawtooth', 0.18, 190);
    playTone(240, 0.22, 'triangle', 0.2, 120, 0.11);
  }

  function playNewHighScore() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.14, 'triangle', 0.22, null, idx * 0.09);
    });
  }

  function playGameOver() {
    const notes = [392.0, 349.23, 329.63, 261.63];
    notes.forEach((n, idx) => {
      playTone(n, 0.2, 'sawtooth', 0.16, null, idx * 0.14);
    });
  }

  function tickBgm() {
    if (settings.muted || settings.bgmVolume <= 0) return;
    const ac = ensureContext();
    if (!ac) return;

    const freq = MELODY[bgmStep % MELODY.length];
    bgmStep += 1;
    if (freq <= 0) return;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const vol = Math.max(0.001, 0.09 * settings.bgmVolume);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  function startMusic() {
    ensureContext();
    if (bgmTimer) return;
    bgmTimer = setInterval(tickBgm, 230);
  }

  function stopMusic() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function getSettings() {
    return { ...settings };
  }

  function setMuted(muted) {
    settings.muted = Boolean(muted);
    window.StorageManager?.saveAudioSettings(settings);
  }

  function toggleMute() {
    setMuted(!settings.muted);
    return settings.muted;
  }

  function setBgmVolume(val) {
    settings.bgmVolume = Math.min(1, Math.max(0, Number(val)));
    window.StorageManager?.saveAudioSettings(settings);
  }

  function setSfxVolume(val) {
    settings.sfxVolume = Math.min(1, Math.max(0, Number(val)));
    window.StorageManager?.saveAudioSettings(settings);
  }

  return {
    ensureContext,
    playClick,
    playCatchGood,
    playCatchBad,
    playLoseLife,
    playNewHighScore,
    playGameOver,
    startMusic,
    stopMusic,
    getSettings,
    setMuted,
    toggleMute,
    setBgmVolume,
    setSfxVolume,
  };
})();
