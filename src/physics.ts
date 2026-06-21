import type { Ball, Block, Spring, Vec2, Goal } from './types.js';

export const GRAVITY = 0.55;
export const FRICTION = 0.995;
export const BOUNCE_BALL = 0.55;
export const BOUNCE_BLOCK = 0.35;
export const MAX_SPEED = 28;

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function dist(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function dist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function circleRectCollision(
  cx: number, cy: number, cr: number,
  rx: number, ry: number, rw: number, rh: number
): { collided: boolean; nx: number; ny: number; penetration: number } {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const d2 = dx * dx + dy * dy;
  if (d2 < cr * cr) {
    const d = Math.sqrt(d2) || 0.0001;
    let nx: number, ny: number, penetration: number;
    if (d === 0.0001) {
      const centerX = rx + rw / 2;
      const centerY = ry + rh / 2;
      const cdx = cx - centerX;
      const cdy = cy - centerY;
      if (Math.abs(cdx) / rw > Math.abs(cdy) / rh) {
        nx = cdx > 0 ? 1 : -1;
        ny = 0;
        penetration = cr + rw / 2 - Math.abs(cdx);
      } else {
        nx = 0;
        ny = cdy > 0 ? 1 : -1;
        penetration = cr + rh / 2 - Math.abs(cdy);
      }
    } else {
      nx = dx / d;
      ny = dy / d;
      penetration = cr - d;
    }
    return { collided: true, nx, ny, penetration };
  }
  return { collided: false, nx: 0, ny: 0, penetration: 0 };
}

export function updateBallPhysics(ball: Ball, boundsW: number, boundsH: number): void {
  if (!ball.isLaunched || !ball.isMoving) return;

  ball.vy += GRAVITY;
  ball.vx *= FRICTION;
  ball.vy *= FRICTION;

  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed > MAX_SPEED) {
    ball.vx = (ball.vx / speed) * MAX_SPEED;
    ball.vy = (ball.vy / speed) * MAX_SPEED;
  }

  ball.x += ball.vx;
  ball.y += ball.vy;

  if (ball.x - ball.radius < 0) {
    ball.x = ball.radius;
    ball.vx = -ball.vx * BOUNCE_BALL;
  }
  if (ball.x + ball.radius > boundsW) {
    ball.x = boundsW - ball.radius;
    ball.vx = -ball.vx * BOUNCE_BALL;
  }
  if (ball.y - ball.radius < 0) {
    ball.y = ball.radius;
    ball.vy = -ball.vy * BOUNCE_BALL;
  }
  if (ball.y + ball.radius > boundsH) {
    ball.y = boundsH - ball.radius;
    ball.vy = -ball.vy * BOUNCE_BALL;
    ball.vx *= 0.9;
  }

  if (speed < 0.15 && ball.y + ball.radius >= boundsH - 0.5) {
    ball.vx = 0;
    ball.vy = 0;
    ball.isMoving = false;
  }
}

export function updateBlockPhysics(block: Block, boundsW: number, boundsH: number): void {
  if (block.destroyed) return;
  if (block.vx === 0 && block.vy === 0) return;

  block.vy += GRAVITY * 0.8;
  block.vx *= 0.985;
  block.vy *= 0.99;

  const speed = Math.sqrt(block.vx * block.vx + block.vy * block.vy);
  if (speed > MAX_SPEED * 1.2) {
    block.vx = (block.vx / speed) * MAX_SPEED * 1.2;
    block.vy = (block.vy / speed) * MAX_SPEED * 1.2;
  }

  block.x += block.vx;
  block.y += block.vy;

  if (block.x < 0) {
    block.x = 0;
    block.vx = -block.vx * BOUNCE_BLOCK;
  }
  if (block.x + block.width > boundsW) {
    block.x = boundsW - block.width;
    block.vx = -block.vx * BOUNCE_BLOCK;
  }
  if (block.y < 0) {
    block.y = 0;
    block.vy = -block.vy * BOUNCE_BLOCK;
  }
  if (block.y + block.height > boundsH) {
    block.y = boundsH - block.height;
    block.vy = -block.vy * BOUNCE_BLOCK;
    block.vx *= 0.85;
    if (Math.abs(block.vy) < 0.5) block.vy = 0;
    if (Math.abs(block.vx) < 0.15) block.vx = 0;
  }
}

export function ballBlockCollision(ball: Ball, block: Block): {
  collided: boolean; nx: number; ny: number; penetration: number;
} {
  if (block.destroyed) return { collided: false, nx: 0, ny: 0, penetration: 0 };
  return circleRectCollision(
    ball.x, ball.y, ball.radius,
    block.x, block.y, block.width, block.height
  );
}

export function resolveBallBlockCollision(
  ball: Ball, block: Block,
  nx: number, ny: number, penetration: number
): void {
  const SLOP = 0.02;
  const POSITION_CORRECTION = 1.15;
  const BAUMGARTE_BIAS = 0.4;

  const correction = Math.max(penetration - SLOP, 0) * POSITION_CORRECTION;
  ball.x += nx * correction;
  ball.y += ny * correction;

  const rvx = ball.vx - block.vx;
  const rvy = ball.vy - block.vy;
  const dot = rvx * nx + rvy * ny;

  if (dot < 0) {
    ball.vx -= (1 + BOUNCE_BALL) * dot * nx;
    ball.vy -= (1 + BOUNCE_BALL) * dot * ny;
    ball.vx += nx * BAUMGARTE_BIAS * correction;
    ball.vy += ny * BAUMGARTE_BIAS * correction;

    const impact = Math.abs(dot);
    if (impact > 1.5) {
      block.vx += nx * impact * 0.4;
      block.vy += ny * impact * 0.4;
    }
  } else {
    ball.vx += nx * BAUMGARTE_BIAS * correction;
    ball.vy += ny * BAUMGARTE_BIAS * correction;
  }
}

export function applyMagnetForce(
  ball: Ball, block: Block, magnetRadius: number, magnetStrength: number
): void {
  const centerX = block.x + block.width / 2;
  const centerY = block.y + block.height / 2;
  const dx = centerX - ball.x;
  const dy = centerY - ball.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < magnetRadius && d > 1) {
    const force = magnetStrength * (1 - d / magnetRadius);
    ball.vx += (dx / d) * force;
    ball.vy += (dy / d) * force;
  }
}

export function checkSpringCollision(
  ball: Ball, spring: Spring
): { collided: boolean; springPower: number } {
  const col = circleRectCollision(
    ball.x, ball.y, ball.radius,
    spring.x, spring.y, spring.width, spring.height
  );
  return { collided: col.collided, springPower: spring.power };
}

export function resolveSpringCollision(
  ball: Ball, spring: Spring
): void {
  ball.y = spring.y - ball.radius - 0.5;
  ball.vy = -spring.power;
  if (Math.abs(ball.vx) < 0.5) {
    ball.vx += (Math.random() - 0.5) * 2;
  }
  spring.triggerTime = Date.now();
}

export function checkGoalReached(ball: Ball, goal: Goal): boolean {
  const d = dist2(ball.x, ball.y, goal.x, goal.y);
  return d < ball.radius + goal.radius * 0.8;
}
