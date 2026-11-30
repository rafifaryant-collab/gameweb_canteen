/**
 * Persistent LocalStorage helper for high scores, nickname, and audio settings.
 */
window.StorageManager = (function () {
  const KEYS = {
    HIGH_SCORE: 'canteen_rush_high_score',
    NICKNAME: 'canteen_rush_nickname',
    AUDIO: 'canteen_rush_audio',
  };

  function getHighScore() {
    try {
      const raw = localStorage.getItem(KEYS.HIGH_SCORE);
      const parsed = parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  /**
   * Saves a new high score only if it strictly beats the stored score.
   * Returns true if a new record was set.
   */
  function saveHighScore(score) {
    const clean = Math.max(0, Math.floor(Number(score) || 0));
    const current = getHighScore();
    if (clean > current) {
      try {
        localStorage.setItem(KEYS.HIGH_SCORE, String(clean));
      } catch {
        // Ignore storage quota errors
      }
      return true;
    }
    return false;
  }

  function getNickname() {
    try {
      return localStorage.getItem(KEYS.NICKNAME) || '';
    } catch {
      return '';
    }
  }

  function saveNickname(name) {
    try {
      localStorage.setItem(KEYS.NICKNAME, String(name || '').trim());
    } catch {
      // Ignore storage errors
    }
  }

  function getAudioSettings() {
    const defaults = { muted: false, bgmVolume: 0.55, sfxVolume: 0.8 };
    try {
      const raw = localStorage.getItem(KEYS.AUDIO);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        muted: Boolean(parsed.muted),
        bgmVolume: typeof parsed.bgmVolume === 'number' ? Math.min(1, Math.max(0, parsed.bgmVolume)) : defaults.bgmVolume,
        sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.min(1, Math.max(0, parsed.sfxVolume)) : defaults.sfxVolume,
      };
    } catch {
      return defaults;
    }
  }

  function saveAudioSettings(settings) {
    try {
      localStorage.setItem(KEYS.AUDIO, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }

  return {
    getHighScore,
    saveHighScore,
    getNickname,
    saveNickname,
    getAudioSettings,
    saveAudioSettings,
  };
})();
