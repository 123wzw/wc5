export type BlockType = 'red' | 'blue' | 'green';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Block {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  type: BlockType;
  destroyed: boolean;
  vx: number;
  vy: number;
  exploded?: boolean;
  magnetizing?: boolean;
}

export interface Spring {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  power: number;
  triggerTime: number;
}

export type PortalType = 'entry' | 'exit';

export interface Portal {
  id: number;
  x: number;
  y: number;
  radius: number;
  type: PortalType;
  linkedId: number;
  cooldownUntil: number;
  phase: number;
}

export interface Goal {
  x: number;
  y: number;
  radius: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  isLaunched: boolean;
  isMoving: boolean;
}

export interface LevelConfig {
  name: string;
  width: number;
  height: number;
  ballStart: Vec2;
  goal: Goal;
  blocks: Array<{
    x: number;
    y: number;
    width: number;
    height: number;
    type: BlockType;
  }>;
  springs: Array<{
    x: number;
    y: number;
    width?: number;
    height?: number;
    power?: number;
  }>;
  portals?: Array<{
    x: number;
    y: number;
    radius?: number;
    type: 'entry' | 'exit';
    linkedId?: number;
  }>;
  maxShots?: number;
}

export interface Level {
  config: LevelConfig;
  blocks: Block[];
  springs: Spring[];
  portals: Portal[];
  goal: Goal;
  ball: Ball;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface GameState {
  currentLevel: number;
  shots: number;
  isAiming: boolean;
  aimStart: Vec2 | null;
  aimCurrent: Vec2 | null;
  power: number;
  status: 'ready' | 'aiming' | 'flying' | 'won' | 'lost';
  upArrowPressed: boolean;
}
