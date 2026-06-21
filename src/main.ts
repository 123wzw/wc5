import type { Level, LevelConfig, GameState, Particle, Vec2, Block } from './types.js';
import {
  GRAVITY, updateBallPhysics, updateBlockPhysics, ballBlockCollision,
  resolveBallBlockCollision, applyMagnetForce, checkSpringCollision,
  resolveSpringCollision, checkGoalReached, clamp, dist2,
} from './physics.js';
import { createLevelFromConfig, BUILTIN_LEVELS, loadLevelFromFile, validateLevelConfig } from './levels.js';
import { drawGame } from './renderer.js';

const MAGNET_RADIUS = 180;
const MAGNET_STRENGTH = 0.45;
const EXPLOSION_RADIUS = 140;
const EXPLOSION_FORCE = 16;
const MAX_POWER = 25;
const STORAGE_KEY = 'catapult_puzzle_save_v1';
const JITTER_WINDOW = 10;
const JITTER_THRESHOLD = 0.6;
const JITTER_COLLISION_THRESHOLD = 3;

interface ExplosionFX {
  x: number;
  y: number;
  radius: number;
  progress: number;
}

interface SaveData {
  unlockedLevels: number;
  bestShots: Record<number, number>;
  savedAt: number;
}

interface JitterTracker {
  positions: Vec2[];
  collisionCounts: number[];
  stuckCounter: number;
}

class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private levels: LevelConfig[] = [...BUILTIN_LEVELS];
  private currentLevelIdx: number = 0;
  private level!: Level;
  private state!: GameState;
  private particles: Particle[] = [];
  private explosions: ExplosionFX[] = [];
  private lastTime: number = 0;
  private rafId: number | null = null;
  private jitter: JitterTracker = { positions: [], collisionCounts: [], stuckCounter: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context not available');
    this.ctx = ctx;
    this.initState();
    this.loadSavedProgress();
    this.loadLevel(0);
    this.bindEvents();
    this.updateUI();
  }

  private loadSavedProgress(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data: SaveData = JSON.parse(raw);
        this.currentLevelIdx = clamp(data.unlockedLevels ?? 0, 0, this.levels.length - 1);
        console.log('[Save] 已恢复进度：解锁到第', data.unlockedLevels + 1, '关');
      }
    } catch (e) {
      console.warn('[Save] 读取存档失败，将使用初始状态：', e);
    }
  }

  private saveProgress(): boolean {
    try {
      const data: SaveData = {
        unlockedLevels: this.currentLevelIdx,
        bestShots: {},
        savedAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('[Save] 保存失败：', e);
      return false;
    }
  }

  public triggerSaveWithToast(): boolean {
    const ok = this.saveProgress();
    this.showToast(ok ? '💾 进度已保存！刷新后会从当前关卡继续' : '❌ 保存失败，请检查浏览器设置');
    return ok;
  }

  private initState(): void {
    this.state = {
      currentLevel: 0,
      shots: 0,
      isAiming: false,
      aimStart: null,
      aimCurrent: null,
      power: 0,
      status: 'ready',
      upArrowPressed: false,
    };
  }

  private resetJitterTracker(): void {
    this.jitter = { positions: [], collisionCounts: [], stuckCounter: 0 };
  }

  private loadLevel(idx: number): void {
    if (idx < 0 || idx >= this.levels.length) return;
    this.currentLevelIdx = idx;
    this.level = createLevelFromConfig(this.levels[idx]);
    this.canvas.width = this.level.config.width;
    this.canvas.height = this.level.config.height;
    this.particles = [];
    this.explosions = [];
    this.state.currentLevel = idx;
    this.state.shots = 0;
    this.state.status = 'ready';
    this.state.isAiming = false;
    this.state.aimStart = null;
    this.state.aimCurrent = null;
    this.state.power = 0;
    this.resetJitterTracker();
    this.saveProgress();
    this.updateUI();
    this.hideOverlay();
  }

  private resetLevel(): void {
    this.loadLevel(this.currentLevelIdx);
  }

  private nextLevel(): void {
    const next = Math.min(this.currentLevelIdx + 1, this.levels.length - 1);
    this.loadLevel(next);
  }

  async addCustomLevel(file: File): Promise<void> {
    const config = await loadLevelFromFile(file);
    this.levels.push(config);
    this.loadLevel(this.levels.length - 1);
    this.populateLevelSelect();
  }

  private populateLevelSelect(): void {
    const sel = document.getElementById('level-select') as HTMLSelectElement | null;
    if (!sel) return;
    sel.innerHTML = '';
    this.levels.forEach((lvl, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = lvl.name;
      if (i === this.currentLevelIdx) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  private bindEvents(): void {
    this.populateLevelSelect();

    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
    window.addEventListener('mouseup', (e) => this.onMouseUp(e));

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));

    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      this.onMouseDown({ clientX: t.clientX, clientY: t.clientY });
    }, { passive: false });
    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      this.onMouseMove({ clientX: t.clientX, clientY: t.clientY });
    }, { passive: false });
    this.canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      this.onMouseUp({ clientX: 0, clientY: 0 });
    }, { passive: false });

    (document.getElementById('reset-btn') as HTMLButtonElement).addEventListener('click', () => this.resetLevel());
    (document.getElementById('next-btn') as HTMLButtonElement).addEventListener('click', () => this.nextLevel());
    (document.getElementById('save-btn') as HTMLButtonElement | null)?.addEventListener('click', () => {
      this.triggerSaveWithToast();
    });
    (document.getElementById('overlay-btn') as HTMLButtonElement).addEventListener('click', () => {
      if (this.state.status === 'won') this.nextLevel();
      else this.resetLevel();
    });
    (document.getElementById('level-select') as HTMLSelectElement).addEventListener('change', (e) => {
      const idx = parseInt((e.target as HTMLSelectElement).value, 10);
      if (!isNaN(idx)) this.loadLevel(idx);
    });
    (document.getElementById('level-file') as HTMLInputElement).addEventListener('change', async (e) => {
      const files = (e.target as HTMLInputElement).files;
      if (files && files[0]) {
        try {
          await this.addCustomLevel(files[0]);
          alert('关卡导入成功！');
        } catch (err) {
          alert('关卡导入失败：' + (err as Error).message);
        }
      }
    });
  }

  private showToast(msg: string): void {
    const existing = document.getElementById('game-toast');
    if (existing) existing.remove();
    const t = document.createElement('div');
    t.id = 'game-toast';
    t.textContent = msg;
    Object.assign(t.style, {
      position: 'fixed',
      top: '30px',
      left: '50%',
      transform: 'translateX(-50%) translateY(-20px)',
      padding: '12px 28px',
      background: 'linear-gradient(135deg, #10b981, #059669)',
      color: '#fff',
      borderRadius: '12px',
      fontSize: '15px',
      fontWeight: '600',
      zIndex: '9999',
      boxShadow: '0 10px 30px rgba(16, 185, 129, 0.4)',
      opacity: '0',
      transition: 'all 0.3s ease',
      pointerEvents: 'none',
    });
    document.body.appendChild(t);
    requestAnimationFrame(() => {
      t.style.opacity = '1';
      t.style.transform = 'translateX(-50%) translateY(0)';
    });
    setTimeout(() => {
      t.style.opacity = '0';
      t.style.transform = 'translateX(-50%) translateY(-20px)';
      setTimeout(() => t.remove(), 400);
    }, 2400);
  }

  private toCanvas(clientX: number, clientY: number): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (this.canvas.width / rect.width),
      y: (clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  private onMouseDown(e: { clientX: number; clientY: number }): void {
    if (this.state.status === 'won' || this.state.status === 'lost') return;
    const ball = this.level.ball;
    if (ball.isLaunched && ball.isMoving) return;

    const pos = this.toCanvas(e.clientX, e.clientY);
    const d = dist2(pos.x, pos.y, ball.x, ball.y);
    if (d < ball.radius + 60) {
      this.state.status = 'aiming';
      this.state.isAiming = true;
      this.state.aimStart = { x: ball.x, y: ball.y };
      this.state.aimCurrent = pos;
      this.state.power = 0;
    }
  }

  private onMouseMove(e: { clientX: number; clientY: number }): void {
    if (!this.state.isAiming) return;
    const pos = this.toCanvas(e.clientX, e.clientY);
    this.state.aimCurrent = pos;
    const dx = (this.state.aimStart?.x ?? 0) - pos.x;
    const dy = (this.state.aimStart?.y ?? 0) - pos.y;
    this.state.power = clamp(Math.sqrt(dx * dx + dy * dy) * 0.12, 0, MAX_POWER);
  }

  private onMouseUp(_e: { clientX: number; clientY: number }): void {
    if (!this.state.isAiming || !this.state.aimStart || !this.state.aimCurrent) return;

    const dx = this.state.aimStart.x - this.state.aimCurrent.x;
    const dy = this.state.aimStart.y - this.state.aimCurrent.y;
    const dragDist = Math.sqrt(dx * dx + dy * dy);

    if (dragDist >= 5) {
      const vx = clamp(dx * 0.12, -MAX_POWER, MAX_POWER);
      const vy = clamp(dy * 0.12, -MAX_POWER, MAX_POWER);
      const LOB_BONUS = 8;
      const finalVy = vy - (this.state.upArrowPressed ? LOB_BONUS : 0);
      const ball = this.level.ball;
      ball.vx = vx;
      ball.vy = finalVy;
      ball.isLaunched = true;
      ball.isMoving = true;
      this.state.shots += 1;
      this.state.status = 'flying';
      this.spawnLaunchParticles(ball.x, ball.y);
      this.resetJitterTracker();
      this.updateUI();
    }

    this.state.isAiming = false;
    this.state.aimStart = null;
    this.state.aimCurrent = null;
    this.state.power = 0;
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'ArrowUp' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      this.state.upArrowPressed = true;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key === 'ArrowUp' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      this.state.upArrowPressed = false;
    }
  }

  private spawnLaunchParticles(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4 + 1;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 40, maxLife: 40,
        color: `hsl(${40 + Math.random() * 20}, 100%, 70%)`,
        size: 3 + Math.random() * 3,
      });
    }
  }

  private spawnExplosionParticles(x: number, y: number, count: number = 30): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 8 + 2;
      const colors = ['#ef4444', '#f97316', '#fbbf24', '#fcd34d', '#ffffff'];
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        life: 55 + Math.random() * 25,
        maxLife: 80,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 3 + Math.random() * 5,
      });
    }
  }

  private triggerExplosion(block: Block): void {
    if (block.exploded || block.destroyed) return;
    block.exploded = true;
    block.destroyed = true;

    const cx = block.x + block.width / 2;
    const cy = block.y + block.height / 2;

    this.explosions.push({
      x: cx, y: cy,
      radius: EXPLOSION_RADIUS,
      progress: 0,
    });

    this.spawnExplosionParticles(cx, cy, 40);

    const ball = this.level.ball;
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < EXPLOSION_RADIUS * 1.5 && d > 0.01) {
      const force = EXPLOSION_FORCE * (1 - d / (EXPLOSION_RADIUS * 1.5));
      ball.vx += (dx / d) * force;
      ball.vy += (dy / d) * force - force * 0.2;
      ball.isMoving = true;
    }

    for (const b of this.level.blocks) {
      if (b.id === block.id || b.destroyed) continue;
      const bx = b.x + b.width / 2;
      const by = b.y + b.height / 2;
      const bdx = bx - cx;
      const bdy = by - cy;
      const bd = Math.sqrt(bdx * bdx + bdy * bdy);
      if (bd < EXPLOSION_RADIUS && bd > 0.01) {
        const force = EXPLOSION_FORCE * 1.1 * (1 - bd / EXPLOSION_RADIUS);
        b.vx += (bdx / bd) * force;
        b.vy += (bdy / bd) * force - force * 0.25;
      }
    }
  }

  private updateParticles(): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy += GRAVITY * 0.3;
      p.vx *= 0.98;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 1;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateExplosions(): void {
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].progress += 0.06;
      if (this.explosions[i].progress >= 1) {
        this.explosions.splice(i, 1);
      }
    }
  }

  private handleBallBlockCollisions(): number {
    const ball = this.level.ball;
    let totalCollisions = 0;
    const MAX_ITERATIONS = 10;

    for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
      let anyCollisionThisIter = false;

      for (const block of this.level.blocks) {
        if (block.destroyed) continue;

        const col = ballBlockCollision(ball, block);
        if (!col.collided) continue;

        anyCollisionThisIter = true;
        totalCollisions += 1;

        resolveBallBlockCollision(ball, block, col.nx, col.ny, col.penetration);

        if (block.type === 'red' && !block.exploded) {
          this.triggerExplosion(block);
          break;
        }
      }

      if (!anyCollisionThisIter) break;
    }

    return totalCollisions;
  }

  private handleSpringCollisions(): void {
    const ball = this.level.ball;
    for (const spring of this.level.springs) {
      const col = checkSpringCollision(ball, spring);
      if (col.collided && ball.vy > -2) {
        resolveSpringCollision(ball, spring);
        this.spawnLaunchParticles(
          spring.x + spring.width / 2,
          spring.y + spring.height / 2,
        );
        this.state.status = 'flying';
        this.resetJitterTracker();
      }
    }
  }

  private handlePortals(): void {
    const ball = this.level.ball;
    if (!ball.isMoving) return;

    const now = Date.now();

    for (const portal of this.level.portals) {
      if (portal.type !== 'entry') continue;
      if (portal.cooldownUntil > now) continue;

      const d = dist2(ball.x, ball.y, portal.x, portal.y);
      if (d < portal.radius * 0.7) {
        const exitPortal = this.level.portals.find((p) => p.id === portal.linkedId);
        if (!exitPortal) continue;

        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        const speedRatio = speed > 0.1 ? speed : 1;
        const outDirX = ball.vx / speedRatio;
        const outDirY = ball.vy / speedRatio;

        const exitOffset = exitPortal.radius + ball.radius + 4;
        ball.x = exitPortal.x + outDirX * exitOffset;
        ball.y = exitPortal.y + outDirY * exitOffset;

        ball.isMoving = true;
        this.state.status = 'flying';

        exitPortal.cooldownUntil = now + 800;
        portal.cooldownUntil = now + 800;

        this.spawnPortalParticles(portal.x, portal.y, 'entry');
        this.spawnPortalParticles(exitPortal.x, exitPortal.y, 'exit');

        this.resetJitterTracker();
        break;
      }
    }
  }

  private spawnPortalParticles(x: number, y: number, type: 'entry' | 'exit'): void {
    const color = type === 'entry' ? '#c084fc' : '#4ade80';
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1,
        life: 35 + Math.random() * 20,
        maxLife: 55,
        color,
        size: 3 + Math.random() * 4,
      });
    }
  }

  private applyMagnets(): void {
    const ball = this.level.ball;
    if (!ball.isMoving) return;
    for (const block of this.level.blocks) {
      if (block.type === 'blue' && !block.destroyed) {
        applyMagnetForce(ball, block, MAGNET_RADIUS, MAGNET_STRENGTH);
      }
    }
  }

  private detectAndFixJitter(collisionCountThisFrame: number): void {
    const ball = this.level.ball;
    if (!ball.isMoving) return;

    this.jitter.positions.push({ x: ball.x, y: ball.y });
    this.jitter.collisionCounts.push(collisionCountThisFrame);

    if (this.jitter.positions.length > JITTER_WINDOW) {
      this.jitter.positions.shift();
      this.jitter.collisionCounts.shift();
    }

    if (this.jitter.positions.length < JITTER_WINDOW) return;

    let maxDisp = 0;
    const first = this.jitter.positions[0];
    for (let i = 1; i < this.jitter.positions.length; i++) {
      const p = this.jitter.positions[i];
      const d = dist2(first.x, first.y, p.x, p.y);
      if (d > maxDisp) maxDisp = d;
    }

    const highCollisionFrames = this.jitter.collisionCounts.filter(
      (c) => c >= JITTER_COLLISION_THRESHOLD
    ).length;

    const isStuck =
      maxDisp < JITTER_THRESHOLD &&
      highCollisionFrames >= JITTER_WINDOW * 0.5;

    if (isStuck) {
      this.jitter.stuckCounter += 1;

      if (this.jitter.stuckCounter >= 3) {
        console.warn('[Jitter] 检测到球体卡死，执行自动脱困！位移=', maxDisp.toFixed(3), '碰撞帧=', highCollisionFrames);

        const pushAngles = [
          { x: 0, y: -1 },
          { x: -1, y: -1 },
          { x: 1, y: -1 },
          { x: 0, y: 1 },
        ];
        let bestPush = pushAngles[0];
        let farthestDist = -Infinity;

        for (const dir of pushAngles) {
          const testX = ball.x + dir.x * (ball.radius + 3);
          const testY = ball.y + dir.y * (ball.radius + 3);
          let blocked = false;
          for (const b of this.level.blocks) {
            if (b.destroyed) continue;
            if (
              testX + ball.radius > b.x &&
              testX - ball.radius < b.x + b.width &&
              testY + ball.radius > b.y &&
              testY - ball.radius < b.y + b.height
            ) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            const d = dir.y * 2 + Math.abs(dir.x);
            if (d > farthestDist) {
              farthestDist = d;
              bestPush = dir;
            }
          }
        }

        ball.x += bestPush.x * (ball.radius + 5);
        ball.y += bestPush.y * (ball.radius + 3);
        ball.vx = bestPush.x * 5;
        ball.vy = bestPush.y * 8 - 4;

        this.spawnLaunchParticles(ball.x, ball.y);
        this.resetJitterTracker();
      }
    } else {
      this.jitter.stuckCounter = Math.max(0, this.jitter.stuckCounter - 1);
    }
  }

  private checkWin(): void {
    if (this.state.status === 'won' || this.state.status === 'lost') return;
    const ball = this.level.ball;

    if (checkGoalReached(ball, this.level.goal)) {
      this.state.status = 'won';
      ball.vx = 0;
      ball.vy = 0;
      ball.isMoving = false;
      this.spawnExplosionParticles(this.level.goal.x, this.level.goal.y, 50);
      this.saveProgress();
      this.showOverlay('🎉 过关！', `使用了 ${this.state.shots} 次发射（进度已保存）`, '继续下一关');
      return;
    }

    const maxShots = this.level.config.maxShots ?? Infinity;
    if (
      !ball.isMoving && ball.isLaunched &&
      this.state.shots >= maxShots && maxShots > 0
    ) {
      let allStopped = true;
      for (const b of this.level.blocks) {
        if (!b.destroyed && (Math.abs(b.vx) > 0.1 || Math.abs(b.vy) > 0.1)) {
          allStopped = false;
          break;
        }
      }
      if (allStopped) {
        this.state.status = 'lost';
        this.showOverlay('💥 失败', `发射次数已用完 (${this.state.shots}/${maxShots})`, '重新尝试');
      }
    }
  }

  private update(time: number): void {
    const ball = this.level.ball;
    const { width, height } = this.level.config;
    let collisionsThisFrame = 0;

    if (this.state.status === 'flying' || ball.isMoving) {
      for (const b of this.level.blocks) {
        updateBlockPhysics(b, width, height);
      }

      if (ball.isMoving) {
        this.applyMagnets();
        updateBallPhysics(ball, width, height);
        this.handleSpringCollisions();
        this.handlePortals();
        collisionsThisFrame = this.handleBallBlockCollisions();
        this.detectAndFixJitter(collisionsThisFrame);
      }

      this.checkWin();
    }

    this.updateParticles();
    this.updateExplosions();

    this.lastTime = time;
  }

  private render(time: number): void {
    drawGame(
      this.ctx,
      this.level,
      this.state,
      this.particles,
      this.explosions.map((e) => ({ x: e.x, y: e.y, radius: e.radius, progress: e.progress })),
      time,
      GRAVITY,
    );
  }

  private loop = (time: number): void => {
    this.update(time);
    this.render(time);
    this.rafId = requestAnimationFrame(this.loop);
  };

  start(): void {
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private updateUI(): void {
    const levelNameEl = document.getElementById('level-name');
    const shotsEl = document.getElementById('shots-count');
    if (levelNameEl) levelNameEl.textContent = this.level.config.name;
    const maxShots = this.level.config.maxShots ?? '∞';
    if (shotsEl) shotsEl.textContent = `发射次数: ${this.state.shots}/${maxShots}`;
  }

  private showOverlay(title: string, message: string, btnText: string): void {
    const overlay = document.getElementById('overlay');
    const titleEl = document.getElementById('overlay-title');
    const msgEl = document.getElementById('overlay-message');
    const btnEl = document.getElementById('overlay-btn');
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (btnEl) btnEl.textContent = btnText;
    if (overlay) overlay.classList.remove('hidden');
  }

  private hideOverlay(): void {
    const overlay = document.getElementById('overlay');
    if (overlay) overlay.classList.add('hidden');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  if (!canvas) {
    console.error('Canvas element not found');
    return;
  }
  const game = new Game(canvas);
  game.start();
});

export { validateLevelConfig };
