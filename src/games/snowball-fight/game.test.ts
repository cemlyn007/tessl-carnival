import { describe, expect, it } from 'vitest';
import {
  LIVES,
  MAX_SNOWBALLS,
  PLAYER_SPEED,
  PLAYER_Y,
  RETURN_DELAY,
  ROUND_TIME,
  createState,
  returnSpeed,
  step,
  throwSnowball,
  walkTo,
} from './game';

/** Stops everyone walking so a test can aim at them. */
function standStill(state: ReturnType<typeof createState>) {
  for (const person of state.people) person.speed = 0;
}

describe('snowball fight', () => {
  it('starts with full lives, a full clock and no score', () => {
    const state = createState();
    expect(state.lives).toBe(LIVES);
    expect(state.timeLeft).toBe(ROUND_TIME);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.people.length).toBeGreaterThan(0);
  });

  it('throws a snowball up the field towards the aim', () => {
    const state = createState();
    expect(throwSnowball(state, state.playerX, 0)).toBe(true);
    expect(state.thrown).toHaveLength(1);
    expect(state.thrown[0].vy).toBeLessThan(0);
  });

  it(`holds at most ${MAX_SNOWBALLS} snowballs in the air`, () => {
    const state = createState();
    for (let i = 0; i < MAX_SNOWBALLS; i++) expect(throwSnowball(state, 400, 0)).toBe(true);
    expect(throwSnowball(state, 400, 0)).toBe(false);
  });

  it('scores the person you hit, and they wind up to throw back', () => {
    const state = createState();
    standStill(state);
    // The front row, so nobody stands in the way.
    const person = state.people[state.people.length - 1];
    throwSnowball(state, person.x, person.y);
    for (let i = 0; i < 60 && state.hits === 0; i++) step(state, 0.01);
    expect(state.hits).toBe(1);
    expect(state.score).toBe(person.points);
    expect(person.throwIn).not.toBeNull();
  });

  it('throws it back at you after a moment', () => {
    const state = createState();
    standStill(state);
    const person = state.people[0];
    person.throwIn = RETURN_DELAY;
    step(state, RETURN_DELAY / 2);
    expect(state.incoming).toHaveLength(0);
    step(state, RETURN_DELAY);
    expect(state.incoming).toHaveLength(1);
    expect(person.throwIn).toBeNull();
    const ball = state.incoming[0];
    expect(ball.vy).toBeGreaterThan(0);
  });

  it('costs a life when a snowball hits you', () => {
    const state = createState();
    state.incoming.push({ x: state.playerX, y: PLAYER_Y - 10, vx: 0, vy: 100 });
    step(state, 0.01);
    expect(state.lives).toBe(LIVES - 1);
    expect(state.incoming).toHaveLength(0);
  });

  it('lets you dodge by walking out of the way', () => {
    const state = createState();
    state.incoming.push({ x: state.playerX, y: 300, vx: 0, vy: 200 });
    walkTo(state, 0);
    for (let i = 0; i < 100; i++) step(state, 0.01);
    expect(state.lives).toBe(LIVES);
  });

  it('walks at a limited speed', () => {
    const state = createState();
    const start = state.playerX;
    walkTo(state, 0);
    step(state, 0.1);
    expect(start - state.playerX).toBeCloseTo(PLAYER_SPEED * 0.1);
  });

  it('throws back faster the more people you have hit', () => {
    expect(returnSpeed(5)).toBeGreaterThan(returnSpeed(0));
  });

  it('ends the round when you run out of lives', () => {
    const state = createState();
    state.lives = 1;
    state.incoming.push({ x: state.playerX, y: PLAYER_Y, vx: 0, vy: 0 });
    step(state, 0.01);
    expect(state.lives).toBe(0);
    expect(state.phase).toBe('over');
    expect(throwSnowball(state, 400, 0)).toBe(false);
  });

  it('ends the round when the clock runs out', () => {
    const state = createState();
    for (let t = 0; t < ROUND_TIME + 1 && state.phase === 'playing'; t += 0.05) {
      state.incoming = [];
      step(state, 0.05);
    }
    expect(state.phase).toBe('over');
    expect(state.timeLeft).toBe(0);
  });
});
