/**
 * Main UI Controller for Canteen Rush.
 * Connects screens, HUD, audio controls, touch pads, and leaderboard.
 */
document.addEventListener('DOMContentLoaded', () => {
  const $ = (id) => document.getElementById(id);

  const shell = $('game-shell');
  const canvas = $('game-canvas');
  const damageFlash = $('damage-flash');

  // HUD
  const hud = $('gameplay-hud');
  const hudScore = $('hud-score');
  const hudBest = $('hud-best');
  const hudLevel = $('hud-level');
  const hudLives = $('hud-lives');
  const btnHudMute = $('btn-hud-mute');
  const hudMuteIcon = $('hud-mute-icon');
  const btnHudPause = $('btn-hud-pause');

  // Touch controls
  const touchControls = $('touch-controls');
  const touchLeft = $('touch-left');
  const touchRight = $('touch-right');

  // Screens
  const screenMenu = $('screen-menu');
  const screenHowto = $('screen-howto');
  const screenLeaderboard = $('screen-leaderboard');
  const screenPause = $('screen-pause');
  const screenGameover = $('screen-gameover');
  const screenSound = $('screen-sound');

  // Menu & Game Over elements
  const menuHighScore = $('menu-high-score');
  const goFinalScore = $('go-final-score');
  const goHighScore = $('go-high-score');
  const newBestRibbon = $('new-best-ribbon');
  const scoreSubmitForm = $('score-submit-form');
  const nicknameInput = $('nickname-input');
  const btnSubmitScore = $('btn-submit-score');
  const scoreSubmitFeedback = $('score-submit-feedback');

  // Leaderboard elements
  const lbStatus = $('lb-status');
  const lbBody = $('lb-body');

  // Sound modal elements
  const toggleMute = $('toggle-mute');
  const sliderBgm = $('slider-bgm');
  const valBgm = $('val-bgm');
  const sliderSfx = $('slider-sfx');
  const valSfx = $('val-sfx');

  let soundReturnTarget = 'menu';
  let latestFinalScore = 0;

  function showScreen(target) {
    [screenMenu, screenHowto, screenLeaderboard, screenPause, screenGameover].forEach((el) => {
      el.classList.add('hidden');
    });
    if (target) {
      target.classList.remove('hidden');
    }
  }

  function syncHighScoreDisplay() {
    const best = window.StorageManager.getHighScore();
    menuHighScore.textContent = best;
    hudBest.textContent = best;
  }

  function renderLives(lives) {
    const icons = hudLives.querySelectorAll('.heart-icon');
    icons.forEach((img, idx) => {
      if (idx < lives) {
        img.src = 'assets/backgrounds/heart.svg';
        img.classList.remove('lost');
      } else {
        img.src = 'assets/backgrounds/heart-empty.svg';
        img.classList.add('lost');
      }
    });
  }

  function triggerDamageFeedback() {
    damageFlash.classList.add('active');
    shell.classList.remove('shake');
    void shell.offsetWidth; // Force reflow to replay animation
    shell.classList.add('shake');
    setTimeout(() => damageFlash.classList.remove('active'), 180);
  }

  function syncAudioUI() {
    const s = window.AudioManager.getSettings();
    hudMuteIcon.textContent = s.muted ? '🔇' : '🔊';
    toggleMute.setAttribute('aria-pressed', String(s.muted));
    toggleMute.textContent = s.muted ? 'ON' : 'OFF';
    sliderBgm.value = Math.round(s.bgmVolume * 100);
    valBgm.textContent = `${sliderBgm.value}%`;
    sliderSfx.value = Math.round(s.sfxVolume * 100);
    valSfx.textContent = `${sliderSfx.value}%`;
  }

  const engine = new window.CanteenGame.GameEngine(canvas, {
    onStatsChange({ score, lives, level }) {
      hudScore.textContent = score;
      hudLevel.textContent = `LVL ${level}`;
      renderLives(lives);
      const currentBest = window.StorageManager.getHighScore();
      hudBest.textContent = Math.max(currentBest, score);
    },
    onLoseLife(lives) {
      renderLives(lives);
      triggerDamageFeedback();
    },
    onGameOver(finalScore) {
      latestFinalScore = finalScore;
      const isNewBest = window.StorageManager.saveHighScore(finalScore);
      const best = window.StorageManager.getHighScore();

      if (isNewBest && finalScore > 0) {
        window.AudioManager.playNewHighScore();
        newBestRibbon.classList.remove('hidden');
      } else {
        newBestRibbon.classList.add('hidden');
      }

      hud.classList.add('hidden');
      touchControls.classList.add('hidden');
      goFinalScore.textContent = finalScore;
      goHighScore.textContent = best;
      syncHighScoreDisplay();

      nicknameInput.value = window.StorageManager.getNickname();
      btnSubmitScore.disabled = false;
      scoreSubmitFeedback.textContent = '';
      scoreSubmitFeedback.className = 'form-feedback';

      showScreen(screenGameover);
    },
    onTogglePause() {
      if (!engine.running) return;
      if (engine.paused) {
        resumeGame();
      } else {
        pauseGame();
      }
    },
  });

  function startGame() {
    window.AudioManager.playClick();
    showScreen(null);
    hud.classList.remove('hidden');
    if (window.matchMedia('(pointer: coarse), (max-width: 768px)').matches) {
      touchControls.classList.remove('hidden');
    }
    syncHighScoreDisplay();
    engine.start();
  }

  function pauseGame() {
    if (!engine.running || engine.paused) return;
    window.AudioManager.playClick();
    engine.pause();
    showScreen(screenPause);
  }

  function resumeGame() {
    if (!engine.running || !engine.paused) return;
    window.AudioManager.playClick();
    showScreen(null);
    engine.resume();
  }

  function returnToMenu() {
    window.AudioManager.playClick();
    engine.stop();
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    syncHighScoreDisplay();
    showScreen(screenMenu);
  }

  async function openLeaderboard() {
    window.AudioManager.playClick();
    showScreen(screenLeaderboard);
    await refreshLeaderboard();
  }

  async function refreshLeaderboard() {
    lbStatus.textContent = 'Refreshing top 10 scores...';
    lbBody.innerHTML = '<tr><td colspan="3" class="lb-empty">Loading...</td></tr>';

    const res = await window.LeaderboardManager.fetchTopScores();
    lbStatus.textContent = res.message;

    if (!res.ok || res.rows.length === 0) {
      lbBody.innerHTML = '';
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 3;
      td.className = 'lb-empty';
      td.textContent = res.ok ? 'No scores yet. Be the first!' : 'Offline mode — play and beat your local best!';
      tr.appendChild(td);
      lbBody.appendChild(tr);
      return;
    }

    lbBody.innerHTML = '';
    res.rows.forEach((row, index) => {
      const tr = document.createElement('tr');
      const rankTd = document.createElement('td');
      const nameTd = document.createElement('td');
      const scoreTd = document.createElement('td');

      const medals = ['🥇', '🥈', '🥉'];
      rankTd.textContent = medals[index] || `${index + 1}`;
      nameTd.textContent = row.nickname;
      scoreTd.textContent = row.score;

      tr.append(rankTd, nameTd, scoreTd);
      lbBody.appendChild(tr);
    });
  }

  // Button bindings
  $('btn-play').addEventListener('click', startGame);
  $('btn-play-again').addEventListener('click', startGame);
  $('btn-pause-restart').addEventListener('click', startGame);

  $('btn-howto').addEventListener('click', () => {
    window.AudioManager.playClick();
    showScreen(screenHowto);
  });
  $('btn-howto-back').addEventListener('click', () => {
    window.AudioManager.playClick();
    showScreen(screenMenu);
  });

  $('btn-leaderboard').addEventListener('click', openLeaderboard);
  $('btn-lb-refresh').addEventListener('click', () => {
    window.AudioManager.playClick();
    refreshLeaderboard();
  });
  $('btn-lb-back').addEventListener('click', () => {
    window.AudioManager.playClick();
    showScreen(screenMenu);
  });

  btnHudPause.addEventListener('click', pauseGame);
  $('btn-resume').addEventListener('click', resumeGame);
  $('btn-pause-menu').addEventListener('click', returnToMenu);
  $('btn-go-menu').addEventListener('click', returnToMenu);

  btnHudMute.addEventListener('click', () => {
    window.AudioManager.toggleMute();
    syncAudioUI();
    window.AudioManager.playClick();
  });

  $('btn-sound-menu').addEventListener('click', () => {
    window.AudioManager.playClick();
    soundReturnTarget = 'menu';
    screenSound.classList.remove('hidden');
  });

  $('btn-pause-sound').addEventListener('click', () => {
    window.AudioManager.playClick();
    soundReturnTarget = 'pause';
    screenSound.classList.remove('hidden');
  });

  $('btn-sound-close').addEventListener('click', () => {
    window.AudioManager.playClick();
    screenSound.classList.add('hidden');
    if (soundReturnTarget === 'pause') {
      showScreen(screenPause);
    }
  });

  toggleMute.addEventListener('click', () => {
    window.AudioManager.toggleMute();
    syncAudioUI();
    window.AudioManager.playClick();
  });

  sliderBgm.addEventListener('input', (e) => {
    window.AudioManager.setBgmVolume(Number(e.target.value) / 100);
    valBgm.textContent = `${e.target.value}%`;
  });

  sliderSfx.addEventListener('input', (e) => {
    window.AudioManager.setSfxVolume(Number(e.target.value) / 100);
    valSfx.textContent = `${e.target.value}%`;
  });

  $('btn-test-sfx').addEventListener('click', () => {
    window.AudioManager.playCatchGood();
  });

  // Leaderboard submission
  scoreSubmitForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    window.AudioManager.playClick();
    btnSubmitScore.disabled = true;
    scoreSubmitFeedback.textContent = 'Saving...';
    scoreSubmitFeedback.className = 'form-feedback';

    const res = await window.LeaderboardManager.submitScore(nicknameInput.value, latestFinalScore);
    scoreSubmitFeedback.textContent = res.message;
    scoreSubmitFeedback.className = `form-feedback ${res.ok ? 'ok' : 'err'}`;
    if (!res.ok) {
      btnSubmitScore.disabled = false;
    }
  });

  // Mobile on-screen left/right buttons
  function bindTouchPad(btn, dir) {
    const start = (e) => {
      e.preventDefault();
      btn.classList.add('pressed');
      engine.setTouchDirection(dir, true);
    };
    const end = (e) => {
      e.preventDefault();
      btn.classList.remove('pressed');
      engine.setTouchDirection(dir, false);
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointerleave', end);
    btn.addEventListener('pointercancel', end);
  }
  bindTouchPad(touchLeft, 'left');
  bindTouchPad(touchRight, 'right');

  // Auto-pause when browser tab becomes inactive
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine.running && !engine.paused) {
      pauseGame();
    }
  });

  // Initial state
  syncHighScoreDisplay();
  syncAudioUI();
  engine.render();
});
