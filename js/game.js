/**
 * Core Canvas 2D Game Engine for Canteen Rush.
 * Manages sprite preloading, single RAF loop, collisions, particles, and floating text.
 */
window.CanteenGame = (function () {
  const WIDTH = 480;
  const HEIGHT = 640;
  const MAX_LIVES = 3;

  const SPRITE_SOURCES = {
    bg: 'assets/backgrounds/cafeteria.svg',
    student: 'assets/characters/student.svg',
    studentHurt: 'assets/characters/student-hurt.svg',
    burger: 'assets/food/burger.svg',
    pizza: 'assets/food/pizza.svg',
    chicken: 'assets/food/chicken.svg',
    fries: 'assets/food/fries.svg',
    milk: 'assets/food/milk.svg',
    donut: 'assets/food/donut.svg',
    homework: 'assets/obstacles/homework.svg',
    trash: 'assets/obstacles/trash.svg',
    bottle: 'assets/obstacles/bottle.svg',
    pencil: 'assets/obstacles/pencil.svg',
  };

  class GameEngine {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.callbacks = callbacks || {};

      this.sprites = {};
      this.preloadSprites();

      this.player = new window.Player(WIDTH, HEIGHT);
      this.spawner = new window.ObjectSpawner.Manager(WIDTH);

      this.input = { left: false, right: false };
      this.particles = [];
      this.floatingTexts = [];

      this.score = 0;
      this.lives = MAX_LIVES;
      this.level = 1;
      this.running = false;
      this.paused = false;
      this.rafId = null;
      this.lastTime = 0;

      this.bindControls();
    }

    preloadSprites() {
      for (const [key, src] of Object.entries(SPRITE_SOURCES)) {
        const img = new Image();
        img.src = src;
        this.sprites[key] = img;
      }
    }

    bindControls() {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          this.input.left = true;
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          this.input.right = true;
        } else if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && this.running) {
          this.callbacks.onTogglePause?.();
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          this.input.left = false;
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          this.input.right = false;
        }
      });

      // Touch-and-drag directly on the canvas
      const toCanvasX = (clientX) => {
        const rect = this.canvas.getBoundingClientRect();
        return ((clientX - rect.left) / rect.width) * WIDTH;
      };

      let dragging = false;
      this.canvas.addEventListener(
        'pointerdown',
        (e) => {
          if (!this.running || this.paused) return;
          dragging = true;
          this.player.setTargetX(toCanvasX(e.clientX));
        },
        { passive: true }
      );

      window.addEventListener(
        'pointermove',
        (e) => {
          if (!dragging || !this.running || this.paused) return;
          this.player.setTargetX(toCanvasX(e.clientX));
        },
        { passive: true }
      );

      window.addEventListener('pointerup', () => {
        dragging = false;
        this.player.clearTargetX();
      });

      window.addEventListener('pointercancel', () => {
        dragging = false;
        this.player.clearTargetX();
      });
    }

    setTouchDirection(dir, active) {
      if (dir === 'left') this.input.left = active;
      if (dir === 'right') this.input.right = active;
    }

    start() {
      // Prevent multiple simultaneous loops
      this.stopLoop();

      this.score = 0;
      this.lives = MAX_LIVES;
      this.level = 1;
      this.particles = [];
      this.floatingTexts = [];
      this.input.left = false;
      this.input.right = false;
      this.player.reset();
      this.spawner.reset();

      this.running = true;
      this.paused = false;
      this.lastTime = performance.now();

      this.callbacks.onStatsChange?.({
        score: this.score,
        lives: this.lives,
        level: this.level,
      });

      window.AudioManager?.startMusic();
      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    pause() {
      if (!this.running || this.paused) return;
      this.paused = true;
      window.AudioManager?.stopMusic();
    }

    resume() {
      if (!this.running || !this.paused) return;
      this.paused = false;
      this.lastTime = performance.now();
      window.AudioManager?.startMusic();
      if (!this.rafId) {
        this.rafId = requestAnimationFrame((ts) => this.loop(ts));
      }
    }

    stop() {
      this.running = false;
      this.paused = false;
      this.stopLoop();
      window.AudioManager?.stopMusic();
    }

    stopLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    loop(timestamp) {
      if (!this.running) {
        this.rafId = null;
        return;
      }

      const rawDt = (timestamp - this.lastTime) / 1000;
      this.lastTime = timestamp;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      if (!this.paused) {
        this.update(dt);
        this.render();
      }

      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    }

    rectsOverlap(a, b) {
      return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
      );
    }

    spawnParticles(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 65 + Math.random() * 110;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          radius: 3 + Math.random() * 4,
          color,
          life: 0.45 + Math.random() * 0.2,
          maxLife: 0.65,
        });
      }
    }

    addFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 0.85,
        maxLife: 0.85,
      });
    }

    loseLife(reasonText, x, y) {
      this.lives = Math.max(0, this.lives - 1);
      this.player.triggerHurt();
      this.addFloatingText(x, y, reasonText, '#FF595E');
      this.spawnParticles(x, y, '#FF595E', 10);
      this.callbacks.onLoseLife?.(this.lives);

      if (this.lives <= 0) {
        window.AudioManager?.playGameOver();
        this.stop();
        this.render();
        this.callbacks.onGameOver?.(this.score);
      } else {
        window.AudioManager?.playLoseLife();
      }
    }

    update(dt) {
      this.player.update(dt, this.input);
      this.spawner.update(dt, this.score);

      const playerBox = this.player.getHitbox();
      const remaining = [];

      for (const item of this.spawner.items) {
        const itemBox = item.getHitbox();
        const cx = item.x + item.size / 2;
        const cy = item.y + item.size / 2;

        if (this.rectsOverlap(playerBox, itemBox)) {
          if (item.kind === 'good') {
            this.score += item.points;
            window.AudioManager?.playCatchGood();
            this.spawnParticles(cx, cy, '#FFD166', 12);
            this.addFloatingText(cx, cy - 10, `+${item.points}`, '#2E7D32');

            const newLevel = this.spawner.getDifficulty(this.score).level;
            if (newLevel > this.level) {
              this.level = newLevel;
              this.addFloatingText(WIDTH / 2, 130, `LEVEL ${this.level}!`, '#FF9F43');
            }

            this.callbacks.onStatsChange?.({
              score: this.score,
              lives: this.lives,
              level: this.level,
            });
          } else {
            window.AudioManager?.playCatchBad();
            this.loseLife('OUCH! -1 ❤️', cx, cy - 10);
            if (!this.running) return;
          }
          continue;
        }

        // Check floor miss
        if (item.y > HEIGHT + 10) {
          if (item.kind === 'good') {
            this.loseLife('MISSED! -1 ❤️', Math.min(WIDTH - 55, Math.max(55, cx)), HEIGHT - 36);
            if (!this.running) return;
          }
          // Bad objects avoided safely cause no damage
          continue;
        }

        remaining.push(item);
      }

      this.spawner.items = remaining;

      // Update particles
      this.particles = this.particles.filter((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 240 * dt;
        p.life -= dt;
        return p.life > 0;
      });

      // Update floating texts
      this.floatingTexts = this.floatingTexts.filter((ft) => {
        ft.y -= 48 * dt;
        ft.life -= dt;
        return ft.life > 0;
      });
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);

      // Background
      if (this.sprites.bg && this.sprites.bg.complete) {
        ctx.drawImage(this.sprites.bg, 0, 0, WIDTH, HEIGHT);
      } else {
        ctx.fillStyle = '#FFF3D6';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }

      // Falling objects & Player
      this.spawner.draw(ctx, this.sprites);
      this.player.draw(ctx, this.sprites);

      // Particles
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating texts
      for (const ft of this.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = '700 20px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#3E2723';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }
  }

  return { GameEngine };
})();
