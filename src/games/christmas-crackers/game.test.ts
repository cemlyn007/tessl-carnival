import { describe, expect, it } from 'vitest';
import {
  CRACKERS,
  PULL,
  SNAP_PAUSE,
  createState,
  familyPull,
  opponentFor,
  pull,
  scoreForWin,
  step,
} from './game';

describe('christmas crackers', () => {
  it('starts on the first cracker, held in the middle, with no score', () => {
    const state = createState();
    expect(state.cracker).toBe(0);
    expect(state.tug).toBe(0);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('pulling');
  });

  it('moves the cracker towards you with each pull', () => {
    const state = createState();
    expect(pull(state)).toBe(true);
    expect(state.tug).toBeCloseTo(PULL);
  });

  it('lets the family drag the cracker back when you stop pulling', () => {
    const state = createState();
    step(state, 0.5);
    expect(state.tug).toBeLessThan(0);
  });

  it('pulls harder on every cracker', () => {
    for (let i = 1; i < CRACKERS; i++) {
      expect(opponentFor(i).strength).toBeGreaterThan(opponentFor(i - 1).strength);
    }
  });

  it('always pulls the family end, even at the bottom of a surge', () => {
    const opponent = opponentFor(0);
    for (let t = 0; t < 3; t += 0.05) {
      expect(familyPull(opponent, t)).toBeGreaterThan(0);
    }
  });

  it('wins the cracker and scores when it reaches your end', () => {
    const state = createState();
    state.tug = 1 - PULL / 2;
    pull(state);
    expect(state.phase).toBe('snapped');
    expect(state.lastWinner).toBe('you');
    expect(state.score).toBe(scoreForWin(0));
    expect(state.wins).toBe(1);
  });

  it('cannot pull a cracker that has already snapped', () => {
    const state = createState();
    state.phase = 'snapped';
    expect(pull(state)).toBe(false);
    expect(state.tug).toBe(0);
  });

  it('loses the cracker, and the streak, when the family drags it to their end', () => {
    const state = createState();
    state.streak = 3;
    state.tug = -0.999;
    step(state, 0.1);
    expect(state.phase).toBe('snapped');
    expect(state.lastWinner).toBe('family');
    expect(state.score).toBe(0);
    expect(state.streak).toBe(0);
  });

  it('scores 10 a win, plus 5 for each win in a row before it', () => {
    expect(scoreForWin(0)).toBe(10);
    expect(scoreForWin(1)).toBe(15);
    expect(scoreForWin(4)).toBe(30);
  });

  it('builds a streak over consecutive wins', () => {
    const state = createState();
    for (let i = 0; i < 3; i++) {
      state.tug = 0.99;
      pull(state);
      step(state, SNAP_PAUSE);
    }
    expect(state.score).toBe(10 + 15 + 20);
    expect(state.streak).toBe(3);
  });

  it('moves on to a fresh cracker after the pause', () => {
    const state = createState();
    state.tug = 0.99;
    pull(state);
    step(state, SNAP_PAUSE / 2);
    expect(state.phase).toBe('snapped');
    step(state, SNAP_PAUSE / 2);
    expect(state.phase).toBe('pulling');
    expect(state.cracker).toBe(1);
    expect(state.tug).toBe(0);
  });

  it('ends the round after the last cracker snaps', () => {
    const state = createState();
    state.cracker = CRACKERS - 1;
    state.tug = 0.99;
    pull(state);
    step(state, SNAP_PAUSE);
    expect(state.phase).toBe('over');
    expect(state.cracker).toBe(CRACKERS - 1);
  });
});
