import { clamp } from './physics.js';
const COLORS = {
    ball: { main: '#fcd34d', highlight: '#fef3c7', shadow: '#d97706' },
    red: { main: '#ef4444', highlight: '#fca5a5', shadow: '#991b1b' },
    blue: { main: '#3b82f6', highlight: '#93c5fd', shadow: '#1e40af' },
    green: { main: '#22c55e', highlight: '#86efac', shadow: '#15803d' },
    spring: { main: '#a855f7', highlight: '#d8b4fe', shadow: '#6b21a8' },
    portalEntry: { inner: '#c084fc', outer: '#7c3aed', glow: 'rgba(192, 132, 252, 0.45)' },
    portalExit: { inner: '#4ade80', outer: '#16a34a', glow: 'rgba(74, 222, 128, 0.45)' },
    goal: { inner: '#fbbf24', outer: '#f59e0b', glow: 'rgba(251, 191, 36, 0.35)' },
};
export function drawBackground(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0c1929');
    grad.addColorStop(0.5, '#163255');
    grad.addColorStop(1, '#1e3a5f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    const starSeed = [
        [50, 40], [120, 90], [200, 30], [280, 110], [350, 60],
        [420, 130], [500, 50], [580, 100], [650, 35], [720, 120],
        [800, 70], [880, 110], [180, 180], [520, 200], [750, 180],
        [90, 250], [340, 280], [620, 270], [900, 250],
    ];
    for (const [sx, sy] of starSeed) {
        const size = ((sx + sy) % 3) * 0.5 + 0.8;
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
    }
    for (let y = 0; y < h; y += 60) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
    }
}
export function drawGround(ctx, w, h) {
    const groundHeight = 8;
    const grad = ctx.createLinearGradient(0, h - groundHeight, 0, h);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h - groundHeight, w, groundHeight);
    ctx.fillStyle = '#64748b';
    for (let x = 0; x < w; x += 24) {
        ctx.fillRect(x, h - groundHeight, 2, 3);
    }
}
export function drawGoal(ctx, goal, time) {
    const pulse = Math.sin(time * 0.004) * 0.25 + 1;
    const r = goal.radius * pulse;
    ctx.save();
    const glowGrad = ctx.createRadialGradient(goal.x, goal.y, 0, goal.x, goal.y, r * 2.5);
    glowGrad.addColorStop(0, COLORS.goal.glow);
    glowGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, r * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = COLORS.goal.outer;
    ctx.lineWidth = 3;
    ctx.stroke();
    const innerGrad = ctx.createRadialGradient(goal.x - r * 0.3, goal.y - r * 0.3, 0, goal.x, goal.y, r);
    innerGrad.addColorStop(0, '#fef9c3');
    innerGrad.addColorStop(0.4, COLORS.goal.inner);
    innerGrad.addColorStop(1, COLORS.goal.outer);
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(goal.x, goal.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = `bold ${Math.floor(r * 1.1)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', goal.x, goal.y + 1);
    ctx.restore();
}
export function drawPortal(ctx, portal, time) {
    const colors = portal.type === 'entry' ? COLORS.portalEntry : COLORS.portalExit;
    const pulse = Math.sin(time * 0.003 + portal.phase * 4) * 0.1 + 1;
    const r = portal.radius * pulse;
    ctx.save();
    const glowGrad = ctx.createRadialGradient(portal.x, portal.y, 0, portal.x, portal.y, r * 2.2);
    glowGrad.addColorStop(0, colors.glow);
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(portal.x, portal.y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 3; i >= 0; i--) {
        const ringR = r * (0.4 + i * 0.22);
        const alpha = 0.25 + (3 - i) * 0.25;
        ctx.beginPath();
        ctx.arc(portal.x, portal.y, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${portal.type === 'entry' ? '192, 132, 252' : '74, 222, 128'}, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
    }
    const swirlCount = 5;
    for (let i = 0; i < swirlCount; i++) {
        const angle = (time * 0.004 + portal.phase + (i / swirlCount) * Math.PI * 2) % (Math.PI * 2);
        const dist = r * 0.65;
        const px = portal.x + Math.cos(angle) * dist;
        const py = portal.y + Math.sin(angle) * dist;
        const dotR = r * 0.18 + Math.abs(Math.sin(time * 0.008 + i)) * r * 0.1;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, dotR * 2);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, colors.inner);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, dotR * 2, 0, Math.PI * 2);
        ctx.fill();
    }
    const innerGrad = ctx.createRadialGradient(portal.x, portal.y, 0, portal.x, portal.y, r * 0.75);
    innerGrad.addColorStop(0, '#ffffff');
    innerGrad.addColorStop(0.2, colors.inner);
    innerGrad.addColorStop(0.6, colors.outer);
    innerGrad.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(portal.x, portal.y, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.floor(r * 0.6)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(portal.type === 'entry' ? '◉' : '◎', portal.x, portal.y + 1);
    ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
}
export function drawBlock(ctx, block, time) {
    if (block.destroyed)
        return;
    const colors = block.type === 'red' ? COLORS.red
        : block.type === 'blue' ? COLORS.blue
            : COLORS.green;
    ctx.save();
    ctx.translate(block.x + block.width / 2, block.y + block.height / 2);
    const angle = Math.max(-0.05, Math.min(0.05, (block.vx + block.vy) * 0.008));
    ctx.rotate(angle);
    ctx.translate(-block.width / 2, -block.height / 2);
    ctx.shadowColor = colors.shadow;
    ctx.shadowBlur = block.type === 'red' ? 12 + Math.sin(time * 0.01) * 4 : 8;
    ctx.shadowOffsetY = 4;
    const grad = ctx.createLinearGradient(0, 0, 0, block.height);
    grad.addColorStop(0, colors.highlight);
    grad.addColorStop(0.2, colors.main);
    grad.addColorStop(1, colors.shadow);
    ctx.fillStyle = grad;
    roundRect(ctx, 0, 0, block.width, block.height, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    roundRect(ctx, 0, 0, block.width, block.height, 6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    roundRect(ctx, 4, 4, block.width - 8, (block.height - 8) * 0.35, 4);
    ctx.fill();
    if (block.type === 'red') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.font = `bold ${Math.min(block.width, block.height) * 0.45}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💥', block.width / 2, block.height / 2);
    }
    else if (block.type === 'blue') {
        ctx.strokeStyle = `rgba(147, 197, 253, ${0.5 + Math.sin(time * 0.008) * 0.3})`;
        ctx.lineWidth = 2;
        const cx = block.width / 2;
        const cy = block.height / 2;
        for (let i = 1; i <= 3; i++) {
            ctx.beginPath();
            ctx.arc(cx, cy, Math.min(block.width, block.height) * 0.15 * i, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.font = `bold ${Math.min(block.width, block.height) * 0.35}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🧲', cx, cy);
    }
    ctx.restore();
}
export function drawSpring(ctx, spring, time) {
    ctx.save();
    const cx = spring.x + spring.width / 2;
    const triggerElapsed = Date.now() - spring.triggerTime;
    const compress = triggerElapsed < 300 ? Math.sin((triggerElapsed / 300) * Math.PI) * 8 : 0;
    ctx.shadowColor = COLORS.spring.shadow;
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    const grad = ctx.createLinearGradient(0, spring.y, 0, spring.y + spring.height);
    grad.addColorStop(0, COLORS.spring.highlight);
    grad.addColorStop(0.5, COLORS.spring.main);
    grad.addColorStop(1, COLORS.spring.shadow);
    ctx.fillStyle = grad;
    roundRect(ctx, spring.x, spring.y + compress, spring.width, spring.height - compress, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 2;
    const coils = 4;
    const coilW = (spring.width - 12) / coils;
    for (let i = 0; i < coils; i++) {
        ctx.beginPath();
        ctx.moveTo(spring.x + 6 + i * coilW, spring.y + 6 + compress);
        ctx.lineTo(spring.x + 6 + (i + 1) * coilW, spring.y + spring.height - 6);
        ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`↑${spring.power}`, cx, spring.y - 8 + compress);
    ctx.restore();
}
export function drawBall(ctx, ball, time) {
    ctx.save();
    const shadowY = 580;
    const ballToGround = Math.max(0, shadowY - (ball.y + ball.radius));
    const shadowScale = clamp(1 - ballToGround / 400, 0.25, 1);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, shadowY, ball.radius * 0.9 * shadowScale, ball.radius * 0.3 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = COLORS.ball.shadow;
    ctx.shadowBlur = 15;
    ctx.shadowOffsetY = 3;
    const grad = ctx.createRadialGradient(ball.x - ball.radius * 0.35, ball.y - ball.radius * 0.35, ball.radius * 0.1, ball.x, ball.y, ball.radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.2, COLORS.ball.highlight);
    grad.addColorStop(0.55, COLORS.ball.main);
    grad.addColorStop(1, COLORS.ball.shadow);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(ball.x - ball.radius * 0.3, ball.y - ball.radius * 0.35, ball.radius * 0.25, 0, Math.PI * 2);
    ctx.fill();
    if (ball.isMoving && (Math.abs(ball.vx) > 2 || Math.abs(ball.vy) > 2)) {
        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        const trailCount = Math.min(Math.floor(speed / 2), 5);
        for (let i = 1; i <= trailCount; i++) {
            const t = i / (trailCount + 1);
            const tx = ball.x - ball.vx * t * 2.5;
            const ty = ball.y - ball.vy * t * 2.5;
            const tr = ball.radius * (1 - t * 0.7);
            ctx.fillStyle = `rgba(252, 211, 77, ${0.25 * (1 - t)})`;
            ctx.beginPath();
            ctx.arc(tx, ty, tr, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}
export function drawAimingGuide(ctx, ball, aimStart, aimCurrent, power, gravity, time, lobBonus = 0) {
    const dx = aimStart.x - aimCurrent.x;
    const dy = aimStart.y - aimCurrent.y;
    const dragDist = Math.sqrt(dx * dx + dy * dy);
    if (dragDist < 5)
        return;
    const maxPower = 25;
    const launchVx = clamp(dx * 0.12, -maxPower, maxPower);
    const launchVy = clamp(dy * 0.12, -maxPower, maxPower) - lobBonus;
    ctx.save();
    let px = ball.x;
    let py = ball.y;
    let vx = launchVx;
    let vy = launchVy;
    const steps = 60;
    const dt = 0.8;
    ctx.lineWidth = 3;
    for (let i = 0; i < steps; i++) {
        const alpha = 1 - i / steps;
        const colorPct = i / steps;
        const r = Math.floor(255 * (1 - colorPct * 0.4));
        const g = Math.floor(200 + 55 * (1 - colorPct));
        const b = Math.floor(100 + 100 * (1 - colorPct));
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha * 0.7})`;
        vy += gravity * dt;
        const npx = px + vx * dt * 3;
        const npy = py + vy * dt * 3;
        if (i % 2 === 0) {
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(npx, npy);
            ctx.stroke();
        }
        px = npx;
        py = npy;
        if (py > 620 || px < -50 || px > 1020)
            break;
    }
    const arrowX = ball.x + dx * 0.6;
    const arrowY = ball.y + dy * 0.6;
    const angle = Math.atan2(dy, dx);
    const powerPct = clamp(power / maxPower, 0, 1);
    const hue = 120 - powerPct * 120;
    ctx.strokeStyle = `hsla(${hue}, 90%, 60%, 0.9)`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    ctx.lineTo(arrowX, arrowY);
    ctx.stroke();
    const headLen = 12 + powerPct * 8;
    ctx.fillStyle = `hsla(${hue}, 90%, 60%, 0.9)`;
    ctx.beginPath();
    ctx.moveTo(arrowX, arrowY);
    ctx.lineTo(arrowX - Math.cos(angle - 0.5) * headLen, arrowY - Math.sin(angle - 0.5) * headLen);
    ctx.lineTo(arrowX - Math.cos(angle + 0.5) * headLen, arrowY - Math.sin(angle + 0.5) * headLen);
    ctx.closePath();
    ctx.fill();
    const barW = 120;
    const barH = 10;
    const barX = ball.x - barW / 2;
    const barY = ball.y - ball.radius - 32;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    roundRect(ctx, barX, barY, barW, barH, 5);
    ctx.fill();
    const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    fillGrad.addColorStop(0, '#22c55e');
    fillGrad.addColorStop(0.5, '#eab308');
    fillGrad.addColorStop(1, '#ef4444');
    ctx.fillStyle = fillGrad;
    roundRect(ctx, barX + 2, barY + 2, (barW - 4) * powerPct, barH - 4, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚡ ${Math.floor(powerPct * 100)}%`, ball.x, barY - 4);
    ctx.restore();
}
export function drawParticles(ctx, particles) {
    for (const p of particles) {
        const alpha = p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
export function drawExplosion(ctx, x, y, radius, progress) {
    ctx.save();
    const r = radius * progress;
    const alpha = 1 - progress;
    const glowGrad = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8);
    glowGrad.addColorStop(0, `rgba(255, 200, 50, ${alpha * 0.9})`);
    glowGrad.addColorStop(0.4, `rgba(255, 100, 30, ${alpha * 0.6})`);
    glowGrad.addColorStop(1, 'rgba(255, 50, 0, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
    const coreGrad = ctx.createRadialGradient(x, y, 0, x, y, r);
    coreGrad.addColorStop(0, `rgba(255, 255, 220, ${alpha})`);
    coreGrad.addColorStop(0.3, `rgba(255, 220, 80, ${alpha * 0.9})`);
    coreGrad.addColorStop(0.7, `rgba(255, 120, 40, ${alpha * 0.7})`);
    coreGrad.addColorStop(1, `rgba(200, 50, 20, ${alpha * 0.4})`);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
export function drawGame(ctx, level, state, particles, explosions, time, gravity) {
    const { width, height } = level.config;
    drawBackground(ctx, width, height);
    for (const exp of explosions) {
        drawExplosion(ctx, exp.x, exp.y, exp.radius, exp.progress);
    }
    drawGoal(ctx, level.goal, time);
    for (const portal of level.portals) {
        drawPortal(ctx, portal, time);
    }
    for (const spring of level.springs) {
        drawSpring(ctx, spring, time);
    }
    for (const block of level.blocks) {
        drawBlock(ctx, block, time);
    }
    drawParticles(ctx, particles);
    drawBall(ctx, level.ball, time);
    if (state.status === 'aiming' && state.aimStart && state.aimCurrent) {
        const lobBonus = state.upArrowPressed ? 8 : 0;
        drawAimingGuide(ctx, level.ball, state.aimStart, state.aimCurrent, state.power, gravity, time, lobBonus);
    }
    drawGround(ctx, width, height);
}
//# sourceMappingURL=renderer.js.map