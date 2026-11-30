/**
 * Player character controller and renderer.
 */
window.Player = class Player {
  constructor(canvasWidth, canvasHeight) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;
    this.width = 88;
    this.height = 96;
    this.x = (canvasWidth - this.width) / 2;
    this.y = canvasHeight - this.height - 14;
    this.speed = 380; // px/sec
    this.vx = 0;
    this.targetX = null; // Used for touch-and-drag movement
    this.hurtTimer = 0;
    this.walkPhase = 0;
  }

  reset() {
    this.x = (this.canvasWidth - this.width) / 2;
    this.vx = 0;
    this.targetX = null;
    this.hurtTimer = 0;
    this.walkPhase = 0;
  }

  setTargetX(canvasX) {
    this.targetX = canvasX - this.width / 2;
  }

  clearTargetX() {
    this.targetX = null;
  }

  triggerHurt() {
    this.hurtTimer = 0.55;
  }

  update(dt, input) {
    if (this.hurtTimer > 0) {
      this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    }

    let moveDir = 0;
    if (input.left) moveDir -= 1;
    if (input.right) moveDir += 1;

    if (moveDir !== 0) {
      this.targetX = null;
      this.vx = moveDir * this.speed;
      this.x += this.vx * dt;
    } else if (this.targetX !== null) {
      const diff = this.targetX - this.x;
      const maxStep = this.speed * 1.45 * dt;
      if (Math.abs(diff) <= maxStep) {
        this.x = this.targetX;
        this.vx = 0;
      } else {
        this.vx = Math.sign(diff) * this.speed * 1.45;
        this.x += Math.sign(diff) * maxStep;
      }
    } else {
      this.vx *= 0.72;
      if (Math.abs(this.vx) < 4) this.vx = 0;
      this.x += this.vx * dt;
    }

    // Clamp inside game boundaries
    const minX = 6;
    const maxX = this.canvasWidth - this.width - 6;
    if (this.x < minX) {
      this.x = minX;
      this.vx = 0;
    } else if (this.x > maxX) {
      this.x = maxX;
      this.vx = 0;
    }

    if (Math.abs(this.vx) > 20) {
      this.walkPhase += dt * 14;
    } else {
      this.walkPhase = 0;
    }
  }

  /**
   * Forgiving tray-centered hitbox for catching falling items.
   */
  getHitbox() {
    return {
      x: this.x + 12,
      y: this.y + 30,
      width: this.width - 24,
      height: this.height - 38,
    };
  }

  draw(ctx, sprites) {
    const img = this.hurtTimer > 0 ? sprites.studentHurt : sprites.student;
    if (!img || !img.complete) return;

    const bob = Math.abs(Math.sin(this.walkPhase)) * -3.5;
    const tilt = Math.max(-0.08, Math.min(0.08, (this.vx / this.speed) * 0.08));

    ctx.save();
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2 + bob);
    ctx.rotate(tilt);

    // Blink slightly while hurt
    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.7;
    }

    ctx.drawImage(img, -this.width / 2, -this.height / 2, this.width, this.height);
    ctx.restore();
  }
};
