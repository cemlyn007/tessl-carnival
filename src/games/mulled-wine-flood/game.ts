import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** Seconds in a round. Survive this long and the flood stops. */
export const ROUND_TIME = 300;
/** Pixels per second squared, pulling Santa down. */
export const GRAVITY = 1500;
/** Upward speed of a jump, in pixels per second. Enough to rise about 128 pixels. */
export const JUMP_SPEED = 620;
/** Sideways speed while an arrow key is held, in pixels per second. */
export const RUN_SPEED = 260;
export const SANTA_WIDTH = 28;
export const SANTA_HEIGHT = 40;
export const BLOCK_HEIGHT = 16;
/** How fast the wine rises at the start and at the end of the round, in pixels per second. */
export const WINE_START_SPEED = 12;
export const WINE_END_SPEED = 60;
/** Where the wine starts, below the floor Santa stands on. */
export const WINE_START = -60;
/** Pixels of climbing per metre of score. */
export const PIXELS_PER_METRE = 10;
export const SURVIVAL_BONUS = 50;
/** Blocks are laid out this far above the top of the screen. */
const LOOKAHEAD = HEIGHT * 1.5;

export interface Block {
  /** Left edge. */
  x: number;
  /** Top surface, in world pixels up from the floor. */
  y: number;
  width: number;
}

export interface Controls {
  left: boolean;
  right: boolean;
}

export interface MulledWineFloodState {
  /** Santa's left edge. */
  x: number;
  /** Santa's feet, in world pixels up from the floor. */
  y: number;
  vy: number;
  grounded: boolean;
  blocks: Block[];
  /** The top of the mulled wine, in world pixels. */
  wine: number;
  /** Seconds since the round started. */
  time: number;
  /** The highest Santa's feet have been. */
  best: number;
  phase: 'climbing' | 'over';
  outcome: 'drowned' | 'survived' | null;
  random: () => number;
}

/** 0 at the start of the round, 1 at the end. */
export function progress(time: number): number {
  return Math.min(Math.max(time / ROUND_TIME, 0), 1);
}

/** The wine rises slowly at first, and faster and faster as the round goes on. */
export function wineSpeed(time: number): number {
  return WINE_START_SPEED + (WINE_END_SPEED - WINE_START_SPEED) * progress(time);
}

/** How far apart the next blocks are laid: further apart, and narrower, as the round goes on. */
export function spacing(time: number) {
  const p = progress(time);
  return {
    /** Smallest and largest rise from one block to the next. */
    minRise: 45 + 30 * p,
    maxRise: 70 + 40 * p,
    /** Largest sideways shift between the centres of two blocks. */
    maxShift: 120 + 100 * p,
    width: 130 - 50 * p,
  };
}

/** Lays one random block above `below`, in reach of it. */
export function nextBlock(below: Block, time: number, random: () => number): Block {
  const { minRise, maxRise, maxShift, width } = spacing(time);
  const rise = minRise + (maxRise - minRise) * random();
  const shift = (random() * 2 - 1) * maxShift;
  const centre = below.x + below.width / 2 + shift;
  const x = Math.min(Math.max(centre - width / 2, 0), WIDTH - width);
  return { x, y: below.y + rise, width };
}

function layBlocks(state: MulledWineFloodState) {
  const top = state.y + LOOKAHEAD;
  let highest = state.blocks[state.blocks.length - 1];
  while (highest.y < top) {
    highest = nextBlock(highest, state.time, state.random);
    state.blocks.push(highest);
  }
}

export function createState(random: () => number = Math.random): MulledWineFloodState {
  const state: MulledWineFloodState = {
    x: WIDTH / 2 - SANTA_WIDTH / 2,
    y: 0,
    vy: 0,
    grounded: true,
    // The floor: the first block, the whole width of the world.
    blocks: [{ x: 0, y: 0, width: WIDTH }],
    wine: WINE_START,
    time: 0,
    best: 0,
    phase: 'climbing',
    outcome: null,
    random,
  };
  layBlocks(state);
  return state;
}

/** The round's score: metres climbed, plus a bonus for outlasting the flood. */
export function score(state: MulledWineFloodState): number {
  const metres = Math.floor(state.best / PIXELS_PER_METRE);
  return metres + (state.outcome === 'survived' ? SURVIVAL_BONUS : 0);
}

/** Jumps, if Santa is standing on something. Returns whether he jumped. */
export function jump(state: MulledWineFloodState): boolean {
  if (state.phase !== 'climbing' || !state.grounded) return false;
  state.vy = JUMP_SPEED;
  state.grounded = false;
  return true;
}

function landingBlock(state: MulledWineFloodState, fromY: number): Block | undefined {
  if (state.vy > 0) return undefined;
  return state.blocks.find(
    (block) =>
      fromY >= block.y &&
      state.y <= block.y &&
      state.x + SANTA_WIDTH > block.x &&
      state.x < block.x + block.width,
  );
}

/** Advances the game by `dt` seconds, with the arrow keys held as in `controls`. */
export function step(state: MulledWineFloodState, dt: number, controls: Controls): void {
  if (state.phase !== 'climbing') return;

  state.time += dt;
  state.wine += wineSpeed(state.time) * dt;

  const direction = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
  state.x = Math.min(Math.max(state.x + direction * RUN_SPEED * dt, 0), WIDTH - SANTA_WIDTH);

  const fromY = state.y;
  state.vy -= GRAVITY * dt;
  state.y += state.vy * dt;
  const block = landingBlock(state, fromY);
  if (block) {
    state.y = block.y;
    state.vy = 0;
    state.grounded = true;
  } else {
    state.grounded = false;
  }

  state.best = Math.max(state.best, state.y);
  layBlocks(state);
  // Blocks under the wine are gone for good.
  state.blocks = state.blocks.filter((b) => b.y > state.wine - BLOCK_HEIGHT);

  if (state.wine >= state.y) {
    state.phase = 'over';
    state.outcome = 'drowned';
  } else if (state.time >= ROUND_TIME) {
    state.phase = 'over';
    state.outcome = 'survived';
  }
}

/** World y at the bottom of the screen, keeping Santa in the lower part of the view. */
function cameraFor(state: MulledWineFloodState): number {
  return state.y - HEIGHT * 0.35;
}

function drawTree(ctx: CanvasRenderingContext2D, x: number, base: number, size: number) {
  const { colors } = theme;
  ctx.fillStyle = colors.wood;
  ctx.fillRect(x - size * 0.08, base - size * 0.2, size * 0.16, size * 0.2);
  // Three tiers of branches. The theme has no green, so the trees are the deep surface colour.
  ctx.fillStyle = colors.surface;
  for (let tier = 0; tier < 3; tier++) {
    const bottom = base - size * 0.15 - tier * size * 0.25;
    const half = size * (0.45 - tier * 0.1);
    ctx.beginPath();
    ctx.moveTo(x - half, bottom);
    ctx.lineTo(x + half, bottom);
    ctx.lineTo(x, bottom - size * 0.4);
    ctx.fill();
  }
  ctx.fillStyle = colors.stripeA;
  for (const [dx, dy] of [
    [-0.2, 0.3],
    [0.15, 0.45],
    [-0.05, 0.6],
  ]) {
    ctx.beginPath();
    ctx.arc(x + dx * size, base - dy * size, size * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.arc(x, base - size * 0.92, size * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrees(ctx: CanvasRenderingContext2D, camera: number) {
  // Two rows of trees, scrolling slower than the blocks so they sit far behind.
  for (const [parallax, size, gap, offset] of [
    [0.15, 160, 220, 40],
    [0.3, 110, 160, 120],
  ]) {
    const rowSpacing = HEIGHT * 0.9;
    const scroll = (camera * parallax) % rowSpacing;
    for (let row = -1; row < 2; row++) {
      const base = HEIGHT + scroll - row * rowSpacing;
      for (let x = (offset + row * 70) % gap; x < WIDTH + size; x += gap) {
        drawTree(ctx, x, base, size);
      }
    }
  }
}

function drawSanta(ctx: CanvasRenderingContext2D, x: number, feet: number) {
  const { colors } = theme;
  const top = feet - SANTA_HEIGHT;
  // Boots and body.
  ctx.fillStyle = colors.background;
  ctx.fillRect(x + 3, feet - 6, 9, 6);
  ctx.fillRect(x + SANTA_WIDTH - 12, feet - 6, 9, 6);
  ctx.fillStyle = colors.stripeA;
  ctx.fillRect(x, top + 14, SANTA_WIDTH, SANTA_HEIGHT - 20);
  // Belt and buckle.
  ctx.fillStyle = colors.background;
  ctx.fillRect(x, feet - 15, SANTA_WIDTH, 4);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(x + SANTA_WIDTH / 2 - 3, feet - 16, 6, 6);
  // Face, beard and hat.
  ctx.fillStyle = colors.text;
  ctx.fillRect(x + 5, top + 6, SANTA_WIDTH - 10, 8);
  ctx.fillStyle = colors.stripeB;
  ctx.beginPath();
  ctx.moveTo(x + 3, top + 12);
  ctx.lineTo(x + SANTA_WIDTH - 3, top + 12);
  ctx.lineTo(x + SANTA_WIDTH / 2, top + 26);
  ctx.fill();
  ctx.fillStyle = colors.stripeA;
  ctx.beginPath();
  ctx.moveTo(x + 3, top + 6);
  ctx.lineTo(x + SANTA_WIDTH - 3, top + 6);
  ctx.lineTo(x + SANTA_WIDTH + 4, top - 6);
  ctx.fill();
  ctx.fillStyle = colors.stripeB;
  ctx.fillRect(x + 2, top + 4, SANTA_WIDTH - 4, 4);
  ctx.beginPath();
  ctx.arc(x + SANTA_WIDTH + 4, top - 6, 4, 0, Math.PI * 2);
  ctx.fill();
}

function draw(ctx: CanvasRenderingContext2D, state: MulledWineFloodState) {
  const { colors } = theme;
  const camera = cameraFor(state);
  const screenY = (worldY: number) => HEIGHT - (worldY - camera);

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawTrees(ctx, camera);

  for (const block of state.blocks) {
    const top = screenY(block.y);
    if (top < -BLOCK_HEIGHT || top > HEIGHT) continue;
    ctx.fillStyle = colors.wood;
    ctx.fillRect(block.x, top, block.width, BLOCK_HEIGHT);
    // Snow on top.
    ctx.fillStyle = colors.stripeB;
    ctx.fillRect(block.x, top, block.width, 4);
  }

  drawSanta(ctx, state.x, screenY(state.y));

  // The mulled wine, with a slow wave on its surface.
  const surface = screenY(state.wine);
  if (surface < HEIGHT) {
    ctx.fillStyle = colors.stripeA;
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);
    for (let x = 0; x <= WIDTH; x += 20) {
      ctx.lineTo(x, surface + Math.sin(x / 40 + state.time * 2) * 5);
    }
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.fill();
    ctx.fillStyle = colors.danger;
    ctx.fillRect(0, Math.max(surface + 8, 0), WIDTH, 3);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.floor(state.best / PIXELS_PER_METRE)} m`, 16, 30);
  ctx.textAlign = 'right';
  const left = Math.max(ROUND_TIME - state.time, 0);
  const minutes = Math.floor(left / 60);
  const seconds = Math.floor(left % 60);
  ctx.fillText(`${minutes}:${String(seconds).padStart(2, '0')}`, WIDTH - 16, 30);
  if (state.time < 6 && state.phase === 'climbing') {
    ctx.textAlign = 'center';
    ctx.font = canvasFont('small');
    ctx.fillStyle = colors.muted;
    ctx.fillText('Arrow keys to run, space or up to jump. Climb!', WIDTH / 2, 30);
  }

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const headline =
      state.outcome === 'survived' ? 'Santa outlasted the flood!' : 'Santa is in the mulled wine!';
    ctx.fillText(headline, WIDTH / 2, HEIGHT / 2 - 20);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText(`Score ${score(state)}`, WIDTH / 2, HEIGHT / 2 + 20);
    ctx.fillText('Click or press space to start again', WIDTH / 2, HEIGHT / 2 + 50);
  }
}

export const mulledWineFlood: CarnivalGame = {
  id: 'mulled-wine-flood',
  name: 'Mulled Wine Flood',
  description: 'Help Santa jump up the blocks before the rising mulled wine catches him.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const controls: Controls = { left: false, right: false };

    const restart = () => {
      state = createState();
      scoreRecorded = false;
    };
    const onDown = () => {
      if (state.phase === 'over') restart();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'ArrowLeft') controls.left = true;
      else if (event.code === 'ArrowRight') controls.right = true;
      else if (event.code === 'Space' || event.code === 'ArrowUp') {
        if (event.repeat) return event.preventDefault();
        if (state.phase === 'over') restart();
        else jump(state);
      } else return;
      event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'ArrowLeft') controls.left = false;
      else if (event.code === 'ArrowRight') controls.right = false;
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't drop Santa through a block.
      const dt = Math.min((time - last) / 1000, 0.03);
      last = time;
      step(state, dt, controls);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(mulledWineFlood.id, score(state));
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  },
};

export default mulledWineFlood;
