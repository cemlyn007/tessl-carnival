import { describe, expect, it } from 'vitest';
import {
  GRAVITY,
  JUMP_SPEED,
  PIXELS_PER_METRE,
  ROUND_TIME,
  RUN_SPEED,
  SANTA_WIDTH,
  SURVIVAL_BONUS,
  WINE_END_SPEED,
  WINE_START,
  WINE_START_SPEED,
  createState,
  jump,
  nextBlock,
  score,
  spacing,
  step,
  wineSpeed,
} from './game';

const idle = { left: false, right: false };

/** A seeded random number generator, so block layouts repeat. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

describe('mulled wine flood', () => {
  it('starts with Santa on the floor above the wine, with blocks to climb', () => {
    const state = createState(seeded(1));
    expect(state.y).toBe(0);
    expect(state.grounded).toBe(true);
    expect(state.wine).toBe(WINE_START);
    expect(state.blocks.length).toBeGreaterThan(5);
    expect(state.phase).toBe('climbing');
    expect(score(state)).toBe(0);
  });

  it('rises the wine faster and faster over five minutes', () => {
    expect(wineSpeed(0)).toBe(WINE_START_SPEED);
    expect(wineSpeed(ROUND_TIME)).toBe(WINE_END_SPEED);
    for (let t = 10; t <= ROUND_TIME; t += 10) {
      expect(wineSpeed(t)).toBeGreaterThan(wineSpeed(t - 10));
    }
  });

  it('catches a Santa who stands still within a few seconds', () => {
    const state = createState(seeded(10));
    for (let i = 0; i < 3 * 60 && state.phase === 'climbing'; i++) step(state, 1 / 60, idle);
    expect(state.outcome).toBe('drowned');
    expect(state.time).toBeLessThan(3);
  });

  it('lays blocks further apart as the round goes on', () => {
    const early = spacing(0);
    const late = spacing(ROUND_TIME);
    expect(late.minRise).toBeGreaterThan(early.minRise);
    expect(late.maxRise).toBeGreaterThan(early.maxRise);
    expect(late.maxShift).toBeGreaterThan(early.maxShift);
  });

  it('always lays the next block within jumping reach', () => {
    const random = seeded(7);
    for (const time of [0, 150, ROUND_TIME]) {
      for (let i = 0; i < 200; i++) {
        const below = { x: random() * 600, y: 1000, width: spacing(time).width };
        const block = nextBlock(below, time, random);
        const rise = block.y - below.y;
        // A jump reaches its peak at JUMP_SPEED² / 2g, about 128 pixels.
        expect(rise).toBeLessThan((JUMP_SPEED * JUMP_SPEED) / (2 * GRAVITY));
        // Time in the air before falling back to the new block's height.
        const air =
          (JUMP_SPEED + Math.sqrt(JUMP_SPEED * JUMP_SPEED - 2 * GRAVITY * rise)) / GRAVITY;
        const gap = Math.max(
          block.x - (below.x + below.width),
          below.x - (block.x + block.width),
          0,
        );
        expect(gap - SANTA_WIDTH).toBeLessThan(air * RUN_SPEED);
      }
    }
  });

  it('jumps only from a block', () => {
    const state = createState(seeded(2));
    expect(jump(state)).toBe(true);
    expect(state.vy).toBe(JUMP_SPEED);
    expect(jump(state)).toBe(false);
  });

  it('lands on a block from above and records the height climbed', () => {
    const state = createState(seeded(3));
    state.blocks = [{ x: 0, y: 100, width: 800 }];
    state.y = 110;
    state.grounded = false;
    for (let i = 0; i < 30; i++) step(state, 1 / 60, idle);
    expect(state.y).toBe(100);
    expect(state.grounded).toBe(true);
    expect(score(state)).toBe(100 / PIXELS_PER_METRE);
  });

  it('jumps up through a block from below', () => {
    // Always the largest rise, so the next block laid is out of this jump's reach.
    const state = createState(() => 1);
    state.blocks = [
      { x: 0, y: 0, width: 800 },
      { x: 0, y: 60, width: 800 },
    ];
    jump(state);
    for (let i = 0; i < 120; i++) step(state, 1 / 60, idle);
    expect(state.y).toBe(60);
  });

  it('runs left and right, and stops at the walls', () => {
    const state = createState(seeded(5));
    const startX = state.x;
    step(state, 0.1, { left: false, right: true });
    expect(state.x).toBeCloseTo(startX + RUN_SPEED * 0.1);
    for (let i = 0; i < 100; i++) step(state, 0.03, { left: true, right: false });
    expect(state.x).toBe(0);
  });

  it('ends the round when the wine reaches Santa', () => {
    const state = createState(seeded(6));
    state.wine = -0.01;
    step(state, 0.1, idle);
    expect(state.phase).toBe('over');
    expect(state.outcome).toBe('drowned');
    const final = state.time;
    step(state, 1, idle);
    expect(state.time).toBe(final);
  });

  it('adds a bonus for outlasting the flood', () => {
    const state = createState(seeded(8));
    state.y = 5000;
    state.best = 5000;
    state.blocks = [{ x: 0, y: 5000, width: 800 }];
    state.time = ROUND_TIME - 0.01;
    step(state, 0.02, idle);
    expect(state.outcome).toBe('survived');
    expect(score(state)).toBe(5000 / PIXELS_PER_METRE + SURVIVAL_BONUS);
  });

  it('clears away blocks the wine has swallowed', () => {
    const state = createState(seeded(9));
    state.y = 1000;
    state.blocks.push({ x: 0, y: 1000, width: 800 });
    state.wine = 500;
    step(state, 0.01, idle);
    expect(state.blocks.every((b) => b.y > 480)).toBe(true);
  });
});
