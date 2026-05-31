/**
 * Particle Engine for Fix Cascade visual effect
 * Uses raw canvas 2D for maximum performance
 */

const PARTICLE_CONFIG = {
  count: 40,
  colors: ['#10b981', '#06b6d4', '#7c3aed', '#fbbf24'],
  speed: { min: 2, max: 6 },
  size: { min: 3, max: 7 },
  lifetime: 60,
  gravity: 0.15
};

class Particle {
  constructor(x, y, config = PARTICLE_CONFIG) {
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = config.speed.min + Math.random() * (config.speed.max - config.speed.min);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.size = config.size.min + Math.random() * (config.size.max - config.size.min);
    this.color = config.colors[Math.floor(Math.random() * config.colors.length)];
    this.life = config.lifetime;
    this.maxLife = config.lifetime;
    this.gravity = config.gravity;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.life--;
    this.vx *= 0.98;
  }

  draw(ctx) {
    const alpha = this.life / this.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }

  isDead() {
    return this.life <= 0;
  }
}

/** Particles that lerp along a line (green cascade energy along edges). */
class StreamParticle {
  constructor(x0, y0, x1, y1, delayFrames = 0) {
    this.x0 = x0;
    this.y0 = y0;
    this.x1 = x1;
    this.y1 = y1;
    this.t = 0;
    this.speed = 0.045 + Math.random() * 0.035;
    this.wait = delayFrames;
    this.size = 2 + Math.random() * 3;
    const greens = ['#10b981', '#34d399', '#6ee7b7', '#059669'];
    this.color = greens[Math.floor(Math.random() * greens.length)];
    this.trail = [];
    this.maxTrail = 8;
  }

  update() {
    if (this.wait > 0) {
      this.wait--;
      return;
    }
    this.t += this.speed;
    const x = this.x0 + (this.x1 - this.x0) * Math.min(1, this.t);
    const y = this.y0 + (this.y1 - this.y0) * Math.min(1, this.t);
    this.trail.push({ x, y, a: 1 });
    if (this.trail.length > this.maxTrail) this.trail.shift();
    for (let i = 0; i < this.trail.length; i++) {
      this.trail[i].a = (i + 1) / this.trail.length;
    }
  }

  draw(ctx) {
    this.trail.forEach((p, i) => {
      ctx.globalAlpha = p.a * 0.85;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      const s = this.size * (0.5 + 0.5 * p.a);
      ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  isDead() {
    return this.wait <= 0 && this.t >= 1.05;
  }
}

class ExpandingRing {
  constructor(x, y, color = '#10b981') {
    this.x = x;
    this.y = y;
    this.radius = 5;
    this.maxRadius = 60;
    this.color = color;
    this.alpha = 1;
  }

  update() {
    this.radius += 2;
    this.alpha = 1 - (this.radius / this.maxRadius);
  }

  draw(ctx) {
    if (this.alpha <= 0) return;
    ctx.globalAlpha = this.alpha;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  isDead() {
    return this.radius >= this.maxRadius;
  }
}

export class ParticleSystem {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.streams = [];
    this.rings = [];
    this.animating = false;
  }

  resize() {
    this.canvas.width = this.canvas.offsetWidth;
    this.canvas.height = this.canvas.offsetHeight;
  }

  burst(x, y, config = PARTICLE_CONFIG) {
    for (let i = 0; i < config.count; i++) {
      this.particles.push(new Particle(x, y, config));
    }
    const ringColor = config.ringColor ?? '#10b981';
    this.rings.push(new ExpandingRing(x, y, ringColor));
    if (!this.animating) this.animate();
  }

  /** Dense green/cyan burst for cascade resolution (~20 particles). */
  burstGreen(x, y, count = 20) {
    this.burst(x, y, {
      ...PARTICLE_CONFIG,
      count,
      colors: ['#10b981', '#34d399', '#6ee7b7', '#059669', '#047857'],
      ringColor: '#34d399',
    });
  }

  /**
   * Green energy streams from center toward each target (cascade ripple).
   * @param {{x:number,y:number}} centerPos
   * @param {{x:number,y:number}[]} targetPositions
   * @param {number} particleCount ~20 per spec
   * @param {number} staggerMs delay between targets
   */
  cascadeRipple(centerPos, targetPositions, particleCount = 20, staggerMs = 80) {
    if (!centerPos || !targetPositions?.length) return;

    targetPositions.forEach((target, ti) => {
      setTimeout(() => {
        const n = Math.max(8, Math.floor(particleCount / Math.max(1, targetPositions.length)));
        for (let i = 0; i < n; i++) {
          const jitter = 12;
          const ox = centerPos.x + (Math.random() - 0.5) * jitter;
          const oy = centerPos.y + (Math.random() - 0.5) * jitter;
          const tx = target.x + (Math.random() - 0.5) * jitter;
          const ty = target.y + (Math.random() - 0.5) * jitter;
          this.streams.push(new StreamParticle(ox, oy, tx, ty, Math.floor(i * 1.2)));
        }
        this.rings.push(new ExpandingRing(target.x, target.y, '#34d399'));
        if (!this.animating) this.animate();
      }, ti * staggerMs);
    });
  }

  cascadeBurst(positions, delay = 150) {
    positions.forEach((pos, i) => {
      setTimeout(() => {
        this.burst(pos.x, pos.y);
      }, i * delay);
    });
  }

  animate() {
    this.animating = true;
    const loop = () => {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      this.particles = this.particles.filter(p => !p.isDead());
      this.streams = this.streams.filter(s => !s.isDead());
      this.rings = this.rings.filter(r => !r.isDead());

      this.particles.forEach(p => { p.update(); p.draw(this.ctx); });
      this.streams.forEach(s => { s.update(); s.draw(this.ctx); });
      this.rings.forEach(r => { r.update(); r.draw(this.ctx); });

      this.ctx.globalAlpha = 1;

      if (this.particles.length > 0 || this.streams.length > 0 || this.rings.length > 0) {
        requestAnimationFrame(loop);
      } else {
        this.animating = false;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    };
    requestAnimationFrame(loop);
  }

  clear() {
    this.particles = [];
    this.streams = [];
    this.rings = [];
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}

export { PARTICLE_CONFIG };
export default PARTICLE_CONFIG;
