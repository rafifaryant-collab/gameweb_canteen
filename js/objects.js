/**
 * Falling object definitions, fair spawning logic, and difficulty scaling.
 */
window.ObjectSpawner = (function () {
  const GOOD_ITEMS = [
    { key: 'burger', label: 'Burger', points: 10, weight: 20 },
    { key: 'pizza', label: 'Pizza', points: 15, weight: 16 },
    { key: 'chicken', label: 'Fried Chicken', points: 20, weight: 12 },
    { key: 'fries', label: 'French Fries', points: 10, weight: 20 },
    { key: 'milk', label: 'Milk', points: 5, weight: 18 },
    { key: 'donut', label: 'Donut', points: 15, weight: 14 },
  ];

  const BAD_ITEMS = [
    { key: 'homework', label: 'Homework' },
    { key: 'trash', label: 'Trash' },
    { key: 'bottle', label: 'Empty Bottle' },
    { key: 'pencil', label: 'Broken Pencil' },
  ];

  function pickWeightedGood() {
    const total = GOOD_ITEMS.reduce((sum, item) => sum + item.weight, 0);
    let r = Math.random() * total;
    for (const item of GOOD_ITEMS) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return GOOD_ITEMS[0];
  }

  function pickRandomBad() {
    return BAD_ITEMS[Math.floor(Math.random() * BAD_ITEMS.length)];
  }

  class FallingObject {
    constructor({ key, kind, points, x, y, size, speed, rotationSpeed }) {
      this.key = key;
      this.kind = kind; // 'good' | 'bad'
      this.points = points;
      this.x = x;
      this.y = y;
      this.size = size;
      this.speed = speed;
      this.angle = (Math.random() - 0.5) * 0.3;
      this.rotationSpeed = rotationSpeed;
    }

    update(dt) {
      this.y += this.speed * dt;
      this.angle += this.rotationSpeed * dt;
    }

    getHitbox() {
      const pad = 8;
      return {
        x: this.x + pad,
        y: this.y + pad,
        width: this.size - pad * 2,
        height: this.size - pad * 2,
      };
    }

    draw(ctx, sprites) {
      const img = sprites[this.key];
      if (!img || !img.complete) return;

      ctx.save();
      ctx.translate(this.x + this.size / 2, this.y + this.size / 2);
      ctx.rotate(this.angle);
      ctx.drawImage(img, -this.size / 2, -this.size / 2, this.size, this.size);
      ctx.restore();
    }
  }

  class Manager {
    constructor(canvasWidth) {
      this.canvasWidth = canvasWidth;
      this.reset();
    }

    reset() {
      this.items = [];
      this.spawnTimer = 0.4;
      this.lastGoodX = this.canvasWidth / 2;
    }

    getDifficulty(score) {
      const level = 1 + Math.floor(score / 80);
      // Smoothly ramp speed and cap at 355 px/s so it always stays playable
      const baseSpeed = Math.min(355, 145 + score * 0.34);
      // Gradually shorten spawn interval down to 0.42s
      const spawnInterval = Math.max(0.42, 1.05 - Math.min(0.63, score * 0.0014));
      // Bad object probability increases from 24% up to 42%
      const badChance = Math.min(0.42, 0.24 + (level - 1) * 0.025);
      return { level, baseSpeed, spawnInterval, badChance };
    }

    spawnWave(score) {
      const diff = this.getDifficulty(score);
      const size = 54;
      const margin = 14;
      const maxX = this.canvasWidth - size - margin;

      const isBad = Math.random() < diff.badChance;
      if (!isBad) {
        // Keep consecutive good objects reachable by limiting horizontal jump
        const maxReach = 250;
        const minReachX = Math.max(margin, this.lastGoodX - maxReach);
        const maxReachX = Math.min(maxX, this.lastGoodX + maxReach);
        const x = minReachX + Math.random() * Math.max(10, maxReachX - minReachX);
        this.lastGoodX = x;

        const template = pickWeightedGood();
        this.items.push(
          new FallingObject({
            key: template.key,
            kind: 'good',
            points: template.points,
            x,
            y: -size - 10,
            size,
            speed: diff.baseSpeed * (0.92 + Math.random() * 0.16),
            rotationSpeed: (Math.random() - 0.5) * 1.1,
          })
        );

        // At level 3+, occasionally pair a good item with an obstacle well separated horizontally
        if (diff.level >= 3 && Math.random() < 0.28) {
          const badX = x < this.canvasWidth / 2 ? x + 130 + Math.random() * 90 : x - 130 - Math.random() * 90;
          const clampedBadX = Math.max(margin, Math.min(maxX, badX));
          if (Math.abs(clampedBadX - x) > 85) {
            const bad = pickRandomBad();
            this.items.push(
              new FallingObject({
                key: bad.key,
                kind: 'bad',
                points: 0,
                x: clampedBadX,
                y: -size - 35,
                size,
                speed: diff.baseSpeed * (0.95 + Math.random() * 0.18),
                rotationSpeed: (Math.random() - 0.5) * 1.6,
              })
            );
          }
        }
      } else {
        // Spawn a bad object, avoiding overlap with recently spawned items at top
        let x = margin + Math.random() * (maxX - margin);
        for (let attempt = 0; attempt < 5; attempt++) {
          const conflict = this.items.some((it) => it.y < 70 && Math.abs(it.x - x) < 70);
          if (!conflict) break;
          x = margin + Math.random() * (maxX - margin);
        }
        const bad = pickRandomBad();
        this.items.push(
          new FallingObject({
            key: bad.key,
            kind: 'bad',
            points: 0,
            x,
            y: -size - 10,
            size,
            speed: diff.baseSpeed * (0.96 + Math.random() * 0.18),
            rotationSpeed: (Math.random() - 0.5) * 1.8,
          })
        );
      }

      // Add slight randomness to next spawn time
      this.spawnTimer = diff.spawnInterval * (0.82 + Math.random() * 0.36);
    }

    update(dt, score) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnWave(score);
      }

      for (const item of this.items) {
        item.update(dt);
      }
    }

    draw(ctx, sprites) {
      for (const item of this.items) {
        item.draw(ctx, sprites);
      }
    }
  }

  return { Manager };
})();
