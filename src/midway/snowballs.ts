/**
 * Snowball fights on the midway: the player throws snowballs at visitors, and
 * a visitor who gets hit throws one back. Plain functions with no canvas or
 * DOM, so Vitest can run them.
 */

import {
  faceToward,
  isBlocked,
  type MidwayMap,
  type Point,
  type Visitor,
  type Walker,
} from './world';

/** How fast a snowball flies, in tiles a second. */
export const SNOWBALL_SPEED = 9;
/** The furthest anyone can throw, in tiles. */
export const THROW_RANGE = 7;
/** How close, in tiles, a snowball must pass to someone to hit them. */
export const HIT_RADIUS = 0.45;
/** Seconds a hit visitor takes to scoop up snow and throw back. */
export const COMEBACK_DELAY = 0.7;
/** Seconds between the player's throws. */
export const THROW_COOLDOWN = 0.35;
/** Seconds a splat of snow stays on the ground. */
export const SPLAT_LIFE = 0.8;

export interface Snowball {
  from: Point;
  to: Point;
  /** Seconds in the air so far. */
  age: number;
  /** Seconds from the hand to where it lands. */
  flight: number;
  /** True for the player's snowballs, which hit visitors; false for visitors', which hit the player. */
  byPlayer: boolean;
}

export interface Splat extends Point {
  age: number;
}

export interface SnowballFight {
  balls: Snowball[];
  splats: Splat[];
  /** Visitors who were hit, and the seconds until they throw back. */
  comebacks: Map<Visitor, number>;
  /** Seconds until the player can throw again. */
  cooldown: number;
}

export function createFight(): SnowballFight {
  return { balls: [], splats: [], comebacks: new Map(), cooldown: 0 };
}

/** How far through its flight a snowball is, from 0 to 1. */
export function progress(ball: Snowball): number {
  return Math.min(1, ball.age / ball.flight);
}

/** Where a snowball is over the ground. */
export function snowballAt(ball: Snowball): Point {
  const s = progress(ball);
  return {
    x: ball.from.x + (ball.to.x - ball.from.x) * s,
    y: ball.from.y + (ball.to.y - ball.from.y) * s,
  };
}

/**
 * Throws a snowball from a walker towards a point, landing there or at the
 * edge of throwing range, whichever is nearer.
 */
export function throwSnowball(
  fight: SnowballFight,
  thrower: Walker,
  target: Point,
  byPlayer: boolean,
): Snowball | undefined {
  const dx = target.x - thrower.x;
  const dy = target.y - thrower.y;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return undefined;
  const reach = Math.min(distance, THROW_RANGE);
  const ball: Snowball = {
    from: { x: thrower.x, y: thrower.y },
    to: { x: thrower.x + (dx / distance) * reach, y: thrower.y + (dy / distance) * reach },
    age: 0,
    flight: reach / SNOWBALL_SPEED,
    byPlayer,
  };
  faceToward(thrower, target);
  fight.balls.push(ball);
  return ball;
}

/** The player throws, unless they threw a moment ago. */
export function playerThrow(
  fight: SnowballFight,
  player: Walker,
  target: Point,
): Snowball | undefined {
  if (fight.cooldown > 0) return undefined;
  const ball = throwSnowball(fight, player, target, true);
  if (ball) fight.cooldown = THROW_COOLDOWN;
  return ball;
}

/** The nearest visitor within throwing range, if any. */
export function nearestTarget(
  player: Point,
  visitors: readonly Visitor[],
  range = THROW_RANGE,
): Visitor | undefined {
  let nearest: Visitor | undefined;
  let nearestDistance = range;
  for (const visitor of visitors) {
    const distance = Math.hypot(visitor.x - player.x, visitor.y - player.y);
    if (distance <= nearestDistance) {
      nearest = visitor;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** A point straight ahead of a walker, the way they face on screen. */
export function aheadOf(walker: Walker, distance = THROW_RANGE): Point {
  // Screen right and down, turned back into tiles: x is (sx + sy) / 2, y is (sy - sx) / 2.
  const sx = walker.flipped ? -1 : 1;
  const sy = walker.facing === 'front' ? 1 : -1;
  return { x: walker.x + ((sx + sy) / 2) * distance, y: walker.y + ((sy - sx) / 2) * distance };
}

function within(a: Point, b: Point, radius: number) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= radius;
}

/**
 * Moves the fight on by `dt` seconds. Snowballs fly, and burst on the first
 * person they reach, on anything in the way, or where they land. A visitor
 * who is hit stops, turns to the player, and throws back a moment later.
 * Returns what was hit, so the caller can react.
 */
export function updateFight(
  map: MidwayMap,
  fight: SnowballFight,
  player: Walker,
  visitors: readonly Visitor[],
  dt: number,
): { visitorsHit: Visitor[]; playerHit: boolean } {
  const visitorsHit: Visitor[] = [];
  let playerHit = false;
  fight.cooldown = Math.max(0, fight.cooldown - dt);

  for (const [visitor, wait] of fight.comebacks) {
    faceToward(visitor, player);
    if (wait > dt) {
      fight.comebacks.set(visitor, wait - dt);
      continue;
    }
    fight.comebacks.delete(visitor);
    throwSnowball(fight, visitor, player, false);
    visitor.rest = 1.5;
  }

  fight.balls = fight.balls.filter((ball) => {
    ball.age += dt;
    const where = snowballAt(ball);
    const burst = () => {
      fight.splats.push({ ...where, age: 0 });
      return false;
    };
    if (ball.byPlayer) {
      const hit = visitors.find((v) => within(v, where, HIT_RADIUS));
      if (hit) {
        visitorsHit.push(hit);
        hit.path = [];
        hit.walking = false;
        if (!fight.comebacks.has(hit)) fight.comebacks.set(hit, COMEBACK_DELAY);
        return burst();
      }
    } else if (within(player, where, HIT_RADIUS)) {
      playerHit = true;
      return burst();
    }
    if (isBlocked(map, Math.floor(where.x), Math.floor(where.y))) return burst();
    if (ball.age >= ball.flight) return burst();
    return true;
  });

  for (const splat of fight.splats) splat.age += dt;
  fight.splats = fight.splats.filter((s) => s.age < SPLAT_LIFE);
  return { visitorsHit, playerHit };
}
