import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const LIVES = 3;
export const ROUND_TIME = 60;
export const MAX_SNOWBALLS = 3;
export const THROW_SPEED = 650;
export const RETURN_SPEED = 260;
/** Each person you hit throws back a little faster than the last. */
export const RETURN_SPEEDUP = 15;
export const RETURN_DELAY = 0.6;
export const PLAYER_SPEED = 320;
export const PLAYER_RADIUS = 18;
export const PLAYER_Y = HEIGHT - 50;
export const SNOWBALL_RADIUS = 6;
const LANES = [
  { y: 110, speed: 140, radius: 20, points: 30 },
  { y: 190, speed: -100, radius: 24, points: 20 },
  { y: 270, speed: 70, radius: 28, points: 10 },
];
const PEOPLE_PER_LANE = 2;

export interface Person {
  x: number;
  y: number;
  radius: number;
  /** Pixels per second; negative moves left. */
  speed: number;
  points: number;
  /** Seconds until this person throws back, or null when they have nothing to throw. */
  throwIn: number | null;
}

export interface Snowball {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Splat {
  x: number;
  y: number;
  age: number;
}

export interface SnowballFightState {
  people: Person[];
  /** Your snowballs, flying up the field. */
  thrown: Snowball[];
  /** Their snowballs, flying back at you. */
  incoming: Snowball[];
  splats: Splat[];
  playerX: number;
  /** Where the player is walking to. */
  targetX: number;
  lives: number;
  hits: number;
  timeLeft: number;
  score: number;
  phase: 'playing' | 'over';
}

export function createState(): SnowballFightState {
  const spacing = WIDTH / PEOPLE_PER_LANE;
  const people = LANES.flatMap((lane, row) =>
    Array.from({ length: PEOPLE_PER_LANE }, (_, i) => ({
      // Offset each lane so people don't line up in a column.
      x: spacing * i + spacing / 2 + row * 60,
      y: lane.y,
      radius: lane.radius,
      speed: lane.speed,
      points: lane.points,
      throwIn: null,
    })),
  );
  return {
    people,
    thrown: [],
    incoming: [],
    splats: [],
    playerX: WIDTH / 2,
    targetX: WIDTH / 2,
    lives: LIVES,
    hits: 0,
    timeLeft: ROUND_TIME,
    score: 0,
    phase: 'playing',
  };
}

export function touches(ball: Snowball, x: number, y: number, radius: number): boolean {
  return Math.hypot(ball.x - x, ball.y - y) <= radius + SNOWBALL_RADIUS;
}

/** The speed of the snowball thrown back after your `hits`-th hit. */
export function returnSpeed(hits: number): number {
  return RETURN_SPEED + RETURN_SPEEDUP * hits;
}

/** Throws a snowball from the player towards the aim point. Returns false if nothing was thrown. */
export function throwSnowball(state: SnowballFightState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.thrown.length >= MAX_SNOWBALLS) return false;
  const dx = aimX - state.playerX;
  const dy = Math.min(aimY - PLAYER_Y, -1);
  const length = Math.hypot(dx, dy);
  state.thrown.push({
    x: state.playerX,
    y: PLAYER_Y,
    vx: (dx / length) * THROW_SPEED,
    vy: (dy / length) * THROW_SPEED,
  });
  return true;
}

/** Sets where the player walks to, along the bottom of the field. */
export function walkTo(state: SnowballFightState, x: number): void {
  state.targetX = Math.max(PLAYER_RADIUS, Math.min(WIDTH - PLAYER_RADIUS, x));
}

/** A person throws a snowball at where the player is standing now. */
function throwBack(state: SnowballFightState, person: Person): void {
  const dx = state.playerX - person.x;
  const dy = PLAYER_Y - person.y;
  const length = Math.hypot(dx, dy);
  const speed = returnSpeed(state.hits);
  state.incoming.push({
    x: person.x,
    y: person.y,
    vx: (dx / length) * speed,
    vy: (dy / length) * speed,
  });
}

const onField = (ball: Snowball) =>
  ball.y > -10 && ball.y < HEIGHT + 10 && ball.x > -10 && ball.x < WIDTH + 10;

/** Advances the game by `dt` seconds. */
export function step(state: SnowballFightState, dt: number): void {
  if (state.phase !== 'playing') return;

  const gap = state.targetX - state.playerX;
  const move = Math.min(Math.abs(gap), PLAYER_SPEED * dt);
  state.playerX += Math.sign(gap) * move;

  for (const person of state.people) {
    person.x += person.speed * dt;
    if (person.x > WIDTH + person.radius) person.x = -person.radius;
    if (person.x < -person.radius) person.x = WIDTH + person.radius;
    if (person.throwIn !== null) {
      person.throwIn -= dt;
      if (person.throwIn <= 0) {
        person.throwIn = null;
        throwBack(state, person);
      }
    }
  }

  const thrown: Snowball[] = [];
  for (const ball of state.thrown) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Someone already winding up to throw back can't be hit again until they have.
    const person = state.people.find(
      (p) => p.throwIn === null && touches(ball, p.x, p.y, p.radius),
    );
    if (person) {
      state.score += person.points;
      state.hits += 1;
      person.throwIn = RETURN_DELAY;
      state.splats.push({ x: ball.x, y: ball.y, age: 0 });
    } else if (onField(ball)) {
      thrown.push(ball);
    }
  }
  state.thrown = thrown;

  const incoming: Snowball[] = [];
  for (const ball of state.incoming) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (touches(ball, state.playerX, PLAYER_Y, PLAYER_RADIUS)) {
      state.lives -= 1;
      state.splats.push({ x: ball.x, y: ball.y, age: 0 });
    } else if (onField(ball)) {
      incoming.push(ball);
    }
  }
  state.incoming = incoming;

  for (const splat of state.splats) splat.age += dt;
  state.splats = state.splats.filter((s) => s.age < 0.4);

  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.lives <= 0 || state.timeLeft === 0) {
    state.lives = Math.max(0, state.lives);
    state.phase = 'over';
  }
}

function drawPerson(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, hat: string) {
  const { colors } = theme;
  ctx.fillStyle = colors.surface;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.9, r * 0.9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = colors.muted;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hat;
  ctx.fillRect(x - r * 0.55, y - r * 0.65, r * 1.1, r * 0.3);
}

function draw(
  ctx: CanvasRenderingContext2D,
  state: SnowballFightState,
  aim: { x: number; y: number },
) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // Snowdrifts the people walk along.
  ctx.fillStyle = colors.stripeB;
  ctx.globalAlpha = 0.25;
  for (const lane of LANES) {
    ctx.fillRect(0, lane.y + lane.radius, WIDTH, 8);
  }
  ctx.fillRect(0, PLAYER_Y + PLAYER_RADIUS, WIDTH, HEIGHT - PLAYER_Y - PLAYER_RADIUS);
  ctx.globalAlpha = 1;

  for (const person of state.people) {
    const hat = person.throwIn === null ? colors.stripeA : colors.danger;
    drawPerson(ctx, person.x, person.y, person.radius, hat);
    if (person.throwIn !== null) {
      // The snowball they're about to throw back.
      ctx.fillStyle = colors.stripeB;
      ctx.beginPath();
      ctx.arc(
        person.x + person.radius,
        person.y - person.radius * 0.4,
        SNOWBALL_RADIUS,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  drawPerson(ctx, state.playerX, PLAYER_Y, PLAYER_RADIUS, colors.accent);

  ctx.fillStyle = colors.stripeB;
  for (const ball of [...state.thrown, ...state.incoming]) {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, SNOWBALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = colors.stripeB;
  ctx.lineWidth = 3;
  for (const splat of state.splats) {
    ctx.globalAlpha = 1 - splat.age / 0.4;
    ctx.beginPath();
    ctx.arc(splat.x, splat.y, 8 + splat.age * 70, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Aim marker.
  if (state.phase === 'playing') {
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 12);
  ctx.textAlign = 'center';
  ctx.fillText(`Time ${Math.ceil(state.timeLeft)}`, WIDTH / 2, HEIGHT - 12);
  ctx.textAlign = 'right';
  ctx.fillText(`Lives ${state.lives}/${LIVES}`, WIDTH - 16, HEIGHT - 12);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    const headline = state.lives === 0 ? 'Snowed under!' : "Time's up!";
    ctx.fillText(`${headline} You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const snowballFight: CarnivalGame = {
  id: 'snowball-fight',
  name: 'Snowball Fight',
  description: 'Throw snowballs at the crowd, then dodge the ones they throw back.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: 0 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      walkTo(state, aim.x);
    };
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwSnowball(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(snowballFight.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default snowballFight;
