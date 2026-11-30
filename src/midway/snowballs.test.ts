import { describe, expect, it } from 'vitest';
import {
  aheadOf,
  COMEBACK_DELAY,
  createFight,
  nearestTarget,
  playerThrow,
  snowballAt,
  THROW_RANGE,
  throwSnowball,
  updateFight,
} from './snowballs';
import { createWalker, layoutMidway, type MidwayMap, type Visitor } from './world';

function visitorAt(x: number, y: number): Visitor {
  return { ...createWalker({ x, y }), rest: 0, look: 0 };
}

/** Runs the fight in small steps, gathering what was hit. */
function run(
  map: MidwayMap,
  fight: ReturnType<typeof createFight>,
  player: ReturnType<typeof createWalker>,
  visitors: Visitor[],
  seconds: number,
) {
  const hit = { visitors: [] as Visitor[], player: 0 };
  for (let t = 0; t < seconds; t += 0.02) {
    const result = updateFight(map, fight, player, visitors, 0.02);
    hit.visitors.push(...result.visitorsHit);
    if (result.playerHit) hit.player++;
  }
  return hit;
}

// An open stretch of the avenue, clear of booths and props.
const map = layoutMidway(['a', 'b']);
const row = map.height - 6.5;

describe('throwSnowball', () => {
  it('never throws further than the throwing range', () => {
    const fight = createFight();
    const ball = throwSnowball(fight, createWalker({ x: 2, y: 2 }), { x: 30, y: 2 }, true)!;
    expect(ball.to.x - ball.from.x).toBeCloseTo(THROW_RANGE);
    expect(fight.balls).toHaveLength(1);
  });

  it('turns the thrower towards the target', () => {
    const thrower = createWalker({ x: 5, y: 5 });
    throwSnowball(createFight(), thrower, { x: 5, y: 1 }, true);
    expect(thrower.facing).toBe('back');
  });

  it('flies from the hand to where it lands', () => {
    const fight = createFight();
    const ball = throwSnowball(fight, createWalker({ x: 2, y: 2 }), { x: 4, y: 2 }, true)!;
    ball.age = ball.flight / 2;
    expect(snowballAt(ball)).toEqual({ x: 3, y: 2 });
  });
});

describe('playerThrow', () => {
  it('makes the player wait a moment between throws', () => {
    const fight = createFight();
    const player = createWalker({ x: 12, y: row });
    expect(playerThrow(fight, player, { x: 15, y: row })).toBeDefined();
    expect(playerThrow(fight, player, { x: 15, y: row })).toBeUndefined();
    run(map, fight, player, [], 1);
    expect(playerThrow(fight, player, { x: 15, y: row })).toBeDefined();
  });
});

describe('nearestTarget', () => {
  it('picks the closest visitor in range', () => {
    const near = visitorAt(3, 0);
    const far = visitorAt(5, 0);
    const outOfRange = visitorAt(0, THROW_RANGE + 1);
    expect(nearestTarget({ x: 0, y: 0 }, [far, outOfRange, near])).toBe(near);
    expect(nearestTarget({ x: 0, y: 0 }, [outOfRange])).toBeUndefined();
  });
});

describe('aheadOf', () => {
  it('points the way the walker faces on screen', () => {
    const walker = createWalker({ x: 5, y: 5 });
    expect(aheadOf(walker, 2)).toEqual({ x: 7, y: 5 });
    walker.facing = 'back';
    walker.flipped = true;
    expect(aheadOf(walker, 2)).toEqual({ x: 3, y: 5 });
  });
});

describe('updateFight', () => {
  it('hits a visitor in the way, who stops and throws back at the player', () => {
    const fight = createFight();
    const player = createWalker({ x: 11.5, y: row });
    const visitor = visitorAt(11.5, row - 4);
    visitor.path = [{ x: 11.5, y: row - 6 }];
    playerThrow(fight, player, visitor);

    const first = run(map, fight, player, [visitor], 0.6);
    expect(first.visitors).toEqual([visitor]);
    expect(visitor.path).toEqual([]);
    expect(fight.comebacks.has(visitor)).toBe(true);
    expect(fight.splats.length).toBeGreaterThan(0);

    const back = run(map, fight, player, [visitor], COMEBACK_DELAY + 1);
    expect(fight.comebacks.has(visitor)).toBe(false);
    expect(back.player).toBe(1);
    expect(fight.balls).toHaveLength(0);
  });

  it("lets the player dodge a visitor's snowball", () => {
    const fight = createFight();
    const player = createWalker({ x: 11.5, y: row });
    throwSnowball(fight, visitorAt(11.5, row - 4), player, false);
    player.x = 12.5;
    expect(run(map, fight, player, [], 1).player).toBe(0);
  });

  it("doesn't let the player hit themself, or visitors hit each other", () => {
    const fight = createFight();
    const player = createWalker({ x: 11.5, y: row });
    const thrower = visitorAt(11.5, row - 4);
    const bystander = visitorAt(11.5, row - 2);
    throwSnowball(fight, thrower, { x: 11.5, y: row + 2 }, false);
    player.x = 12.5;
    const hit = run(map, fight, player, [thrower, bystander], 1);
    expect(hit.visitors).toEqual([]);
    expect(fight.comebacks.size).toBe(0);
  });

  it('bursts on anything in the way', () => {
    const fight = createFight();
    const booth = map.booths[0];
    const player = createWalker({ x: booth.x - 1.5, y: booth.y + 1 });
    playerThrow(fight, player, { x: booth.x + 4, y: booth.y + 1 });
    run(map, fight, player, [], 0.2);
    expect(fight.balls).toHaveLength(0);
    expect(fight.splats[0].x).toBeLessThan(booth.x + 0.5);
  });
});
