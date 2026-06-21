export const BUILTIN_LEVELS = [
    {
        name: '第一关 - 入门',
        width: 960,
        height: 600,
        ballStart: { x: 100, y: 500 },
        goal: { x: 850, y: 520, radius: 30 },
        blocks: [
            { x: 300, y: 480, width: 80, height: 80, type: 'green' },
            { x: 450, y: 400, width: 80, height: 80, type: 'green' },
            { x: 600, y: 480, width: 80, height: 80, type: 'green' },
        ],
        springs: [
            { x: 720, y: 570, power: 18 },
        ],
        maxShots: 5,
    },
    {
        name: '第二关 - 爆炸威力',
        width: 960,
        height: 600,
        ballStart: { x: 80, y: 500 },
        goal: { x: 880, y: 120, radius: 28 },
        blocks: [
            { x: 350, y: 450, width: 60, height: 60, type: 'red' },
            { x: 280, y: 390, width: 60, height: 60, type: 'green' },
            { x: 420, y: 390, width: 60, height: 60, type: 'green' },
            { x: 350, y: 330, width: 60, height: 60, type: 'green' },
            { x: 600, y: 250, width: 100, height: 40, type: 'green' },
            { x: 750, y: 180, width: 80, height: 40, type: 'green' },
        ],
        springs: [
            { x: 500, y: 570, power: 20 },
        ],
        maxShots: 6,
    },
    {
        name: '第三关 - 磁力陷阱',
        width: 960,
        height: 600,
        ballStart: { x: 80, y: 100 },
        goal: { x: 880, y: 500, radius: 30 },
        blocks: [
            { x: 250, y: 200, width: 70, height: 70, type: 'blue' },
            { x: 450, y: 320, width: 70, height: 70, type: 'blue' },
            { x: 650, y: 440, width: 70, height: 70, type: 'green' },
            { x: 350, y: 480, width: 50, height: 50, type: 'red' },
        ],
        springs: [],
        maxShots: 7,
    },
    {
        name: '第四关 - 弹弹乐',
        width: 960,
        height: 600,
        ballStart: { x: 80, y: 500 },
        goal: { x: 50, y: 60, radius: 28 },
        blocks: [
            { x: 200, y: 300, width: 60, height: 60, type: 'green' },
            { x: 400, y: 200, width: 60, height: 60, type: 'green' },
            { x: 600, y: 300, width: 60, height: 60, type: 'green' },
            { x: 800, y: 200, width: 60, height: 60, type: 'green' },
            { x: 150, y: 100, width: 80, height: 40, type: 'blue' },
        ],
        springs: [
            { x: 300, y: 570, power: 22 },
            { x: 500, y: 570, power: 22 },
            { x: 700, y: 570, power: 22 },
        ],
        maxShots: 8,
    },
    {
        name: '第五关 - 综合挑战',
        width: 960,
        height: 600,
        ballStart: { x: 80, y: 500 },
        goal: { x: 880, y: 80, radius: 30 },
        blocks: [
            { x: 250, y: 450, width: 60, height: 60, type: 'red' },
            { x: 180, y: 390, width: 60, height: 60, type: 'green' },
            { x: 320, y: 390, width: 60, height: 60, type: 'green' },
            { x: 250, y: 330, width: 60, height: 60, type: 'blue' },
            { x: 480, y: 280, width: 80, height: 40, type: 'green' },
            { x: 550, y: 200, width: 60, height: 60, type: 'blue' },
            { x: 700, y: 300, width: 60, height: 60, type: 'red' },
            { x: 800, y: 150, width: 100, height: 30, type: 'green' },
        ],
        springs: [
            { x: 420, y: 570, power: 19 },
            { x: 620, y: 570, power: 21 },
        ],
        maxShots: 10,
    },
    {
        name: '第六关 - 时空之门',
        width: 960,
        height: 600,
        ballStart: { x: 80, y: 500 },
        goal: { x: 50, y: 80, radius: 30 },
        blocks: [
            { x: 200, y: 450, width: 70, height: 70, type: 'green' },
            { x: 350, y: 380, width: 70, height: 70, type: 'green' },
            { x: 500, y: 300, width: 100, height: 40, type: 'green' },
            { x: 700, y: 220, width: 70, height: 70, type: 'blue' },
            { x: 850, y: 380, width: 60, height: 60, type: 'red' },
            { x: 150, y: 180, width: 80, height: 40, type: 'green' },
        ],
        springs: [
            { x: 300, y: 570, power: 16 },
        ],
        portals: [
            { x: 800, y: 520, radius: 28, type: 'entry' },
            { x: 120, y: 140, radius: 28, type: 'exit' },
        ],
        maxShots: 6,
    },
];
let blockIdCounter = 0;
let springIdCounter = 0;
let portalIdCounter = 0;
export function createLevelFromConfig(config) {
    blockIdCounter = 0;
    springIdCounter = 0;
    portalIdCounter = 0;
    const blocks = config.blocks.map((b) => ({
        id: ++blockIdCounter,
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        type: b.type,
        destroyed: false,
        vx: 0,
        vy: 0,
    }));
    const springs = config.springs.map((s) => ({
        id: ++springIdCounter,
        x: s.x,
        y: s.y,
        width: s.width ?? 60,
        height: s.height ?? 20,
        power: s.power ?? 18,
        triggerTime: 0,
    }));
    const portalConfigs = config.portals ?? [];
    const portals = portalConfigs.map((p, i) => ({
        id: ++portalIdCounter,
        x: p.x,
        y: p.y,
        radius: p.radius ?? 24,
        type: p.type,
        linkedId: p.linkedId ?? 0,
        cooldownUntil: 0,
        phase: i * 0.5,
    }));
    const entryIds = portals.filter((p) => p.type === 'entry').map((p) => p.id);
    const exitIds = portals.filter((p) => p.type === 'exit').map((p) => p.id);
    for (const portal of portals) {
        if (portal.linkedId === 0) {
            if (portal.type === 'entry' && exitIds.length > 0) {
                portal.linkedId = exitIds[0];
                exitIds.shift();
            }
            else if (portal.type === 'exit' && entryIds.length > 0) {
                portal.linkedId = entryIds[0];
                entryIds.shift();
            }
        }
    }
    const ball = {
        x: config.ballStart.x,
        y: config.ballStart.y,
        vx: 0,
        vy: 0,
        radius: 16,
        isLaunched: false,
        isMoving: false,
    };
    return {
        config,
        blocks,
        springs,
        portals,
        goal: { ...config.goal },
        ball,
    };
}
export function validateLevelConfig(data) {
    if (typeof data !== 'object' || data === null)
        return false;
    const d = data;
    if (typeof d.name !== 'string')
        return false;
    if (typeof d.width !== 'number' || typeof d.height !== 'number')
        return false;
    if (!d.ballStart || typeof d.ballStart !== 'object')
        return false;
    const bs = d.ballStart;
    if (typeof bs.x !== 'number' || typeof bs.y !== 'number')
        return false;
    if (!d.goal || typeof d.goal !== 'object')
        return false;
    const g = d.goal;
    if (typeof g.x !== 'number' || typeof g.y !== 'number' || typeof g.radius !== 'number')
        return false;
    if (!Array.isArray(d.blocks))
        return false;
    for (const b of d.blocks) {
        const block = b;
        if (typeof block.x !== 'number' || typeof block.y !== 'number')
            return false;
        if (typeof block.width !== 'number' || typeof block.height !== 'number')
            return false;
        if (block.type !== 'red' && block.type !== 'blue' && block.type !== 'green')
            return false;
    }
    if (!Array.isArray(d.springs))
        return false;
    for (const s of d.springs) {
        const spring = s;
        if (typeof spring.x !== 'number' || typeof spring.y !== 'number')
            return false;
    }
    if (d.portals !== undefined) {
        if (!Array.isArray(d.portals))
            return false;
        for (const p of d.portals) {
            const portal = p;
            if (typeof portal.x !== 'number' || typeof portal.y !== 'number')
                return false;
            if (portal.type !== 'entry' && portal.type !== 'exit')
                return false;
        }
    }
    return true;
}
export async function loadLevelFromFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target?.result);
                if (!validateLevelConfig(data)) {
                    reject(new Error('关卡配置格式无效'));
                    return;
                }
                resolve(data);
            }
            catch (err) {
                reject(err);
            }
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
    });
}
//# sourceMappingURL=levels.js.map