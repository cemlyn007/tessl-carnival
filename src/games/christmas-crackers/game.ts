import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const CRACKERS = 12;
/** How far one pull moves the cracker towards you. The cracker snaps at 1 or -1. */
export const PULL = 0.05;
/** Seconds the snapped cracker stays on screen before the next one. */
export const SNAP_PAUSE = 1;
export const WIN_POINTS = 10;
export const STREAK_BONUS = 5;
const FAMILY = ['Gran', 'Dad', 'Auntie', 'Cousin', 'Mum', 'Uncle', 'Grandad', 'Little sister'];

export interface Opponent {
  name: string;
  /** Tug per second the opponent pulls with between surges. */
  strength: number;
  /** Surges per second: how often the opponent heaves. */
  surge: number;
}

export interface ChristmasCrackersState {
  /** Index of the cracker being pulled, from 0. */
  cracker: number;
  /** -1 is the opponent's end, 1 is yours. */
  tug: number;
  /** Seconds since this cracker started. */
  time: number;
  score: number;
  wins: number;
  /** Crackers won in a row, ending with the last one. */
  streak: number;
  /** Who won the cracker that just snapped. */
  lastWinner: 'you' | 'family' | null;
  snapTimer: number;
  phase: 'pulling' | 'snapped' | 'over';
}

export function createState(): ChristmasCrackersState {
  return {
    cracker: 0,
    tug: 0,
    time: 0,
    score: 0,
    wins: 0,
    streak: 0,
    lastWinner: null,
    snapTimer: 0,
    phase: 'pulling',
  };
}

/** Each cracker goes round the table, and every one is pulled a little harder. */
export function opponentFor(cracker: number): Opponent {
  return {
    name: FAMILY[cracker % FAMILY.length],
    strength: 0.15 + 0.03 * cracker,
    surge: 0.6 + 0.1 * (cracker % 4),
  };
}

/** How hard the opponent pulls at `time`: their strength, surging up and down by 60%. */
export function familyPull(opponent: Opponent, time: number): number {
  return opponent.strength * (1 + 0.6 * Math.sin(time * opponent.surge * Math.PI * 2));
}

/** A win scores 10, plus 5 for each cracker won in a row just before it. */
export function scoreForWin(streak: number): number {
  return WIN_POINTS + STREAK_BONUS * streak;
}

/** Yanks the cracker towards you. Returns false if no cracker is being pulled. */
export function pull(state: ChristmasCrackersState): boolean {
  if (state.phase !== 'pulling') return false;
  state.tug += PULL;
  settle(state);
  return true;
}

function settle(state: ChristmasCrackersState) {
  if (state.tug >= 1) {
    state.tug = 1;
    state.score += scoreForWin(state.streak);
    state.wins += 1;
    state.streak += 1;
    state.lastWinner = 'you';
  } else if (state.tug <= -1) {
    state.tug = -1;
    state.streak = 0;
    state.lastWinner = 'family';
  } else {
    return;
  }
  state.phase = 'snapped';
  state.snapTimer = SNAP_PAUSE;
}

/** Advances the game by `dt` seconds. */
export function step(state: ChristmasCrackersState, dt: number): void {
  if (state.phase === 'pulling') {
    state.time += dt;
    state.tug -= familyPull(opponentFor(state.cracker), state.time) * dt;
    settle(state);
  } else if (state.phase === 'snapped') {
    state.snapTimer -= dt;
    if (state.snapTimer > 0) return;
    if (state.cracker + 1 >= CRACKERS) {
      state.phase = 'over';
      return;
    }
    state.cracker += 1;
    state.tug = 0;
    state.time = 0;
    state.lastWinner = null;
    state.phase = 'pulling';
  }
}

function drawCracker(ctx: CanvasRenderingContext2D, state: ChristmasCrackersState) {
  const { colors } = theme;
  const centreY = 260;
  const halfLength = 150;
  // The cracker slides with the tug; once snapped, the halves fly apart.
  const centreX = WIDTH / 2 + state.tug * 120;
  const gap = state.phase === 'snapped' ? 40 * (1 - state.snapTimer / SNAP_PAUSE) + 12 : 0;

  for (const side of [-1, 1]) {
    const innerX = centreX + side * gap;
    const outerX = centreX + side * (gap + halfLength);
    const left = Math.min(innerX, outerX);
    // Your half (right) is red, the family's (left) is gold.
    ctx.fillStyle = side === 1 ? colors.stripeA : colors.accent;
    ctx.fillRect(left, centreY - 22, halfLength, 44);
    // The twisted ends.
    ctx.beginPath();
    ctx.moveTo(outerX, centreY - 22);
    ctx.lineTo(outerX + side * 40, centreY - 30);
    ctx.lineTo(outerX + side * 40, centreY + 30);
    ctx.lineTo(outerX, centreY + 22);
    ctx.fill();
    ctx.fillStyle = colors.stripeB;
    for (let i = 1; i < 4; i++) {
      ctx.fillRect(left + (halfLength / 4) * i - 3, centreY - 22, 6, 44);
    }
  }

  if (state.phase === 'snapped') {
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText('BANG!', centreX, centreY - 50);
    ctx.font = canvasFont('body', 'bold');
    ctx.fillStyle = state.lastWinner === 'you' ? colors.text : colors.danger;
    const opponent = opponentFor(state.cracker).name;
    const line =
      state.lastWinner === 'you'
        ? `You won the big end! +${scoreForWin(state.streak - 1)}`
        : `${opponent} won the big end.`;
    ctx.fillText(line, WIDTH / 2, centreY + 80);
  }
}

function draw(ctx: CanvasRenderingContext2D, state: ChristmasCrackersState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Tent awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // The family table.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(40, 330, WIDTH - 80, 24);

  const opponent = opponentFor(Math.min(state.cracker, CRACKERS - 1));
  ctx.font = canvasFont('body', 'bold');
  ctx.fillStyle = colors.muted;
  ctx.textAlign = 'left';
  ctx.fillText(opponent.name, 40, 190);
  ctx.textAlign = 'right';
  ctx.fillText('You', WIDTH - 40, 190);

  // The tug meter: how close the cracker is to snapping either way.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(100, 380, WIDTH - 200, 16);
  ctx.fillStyle = state.tug >= 0 ? colors.accent : colors.danger;
  const meterCentre = WIDTH / 2;
  const meterHalf = (WIDTH - 200) / 2;
  ctx.fillRect(
    Math.min(meterCentre, meterCentre + state.tug * meterHalf),
    380,
    Math.abs(state.tug) * meterHalf,
    16,
  );
  ctx.fillStyle = colors.text;
  ctx.fillRect(meterCentre - 1, 374, 2, 28);

  drawCracker(ctx, state);

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'center';
  ctx.font = canvasFont('small');
  ctx.fillStyle = colors.muted;
  if (state.phase === 'pulling') {
    ctx.fillText('Click or press space as fast as you can to pull!', WIDTH / 2, HEIGHT - 20);
  }
  ctx.textAlign = 'right';
  ctx.font = canvasFont('body', 'bold');
  ctx.fillStyle = colors.text;
  ctx.fillText(
    `Cracker ${Math.min(state.cracker + 1, CRACKERS)}/${CRACKERS}`,
    WIDTH - 16,
    HEIGHT - 20,
  );

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(
      `You won ${state.wins} of ${CRACKERS}! Score ${state.score}`,
      WIDTH / 2,
      HEIGHT / 2,
    );
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const christmasCrackers: CarnivalGame = {
  id: 'christmas-crackers',
  name: 'Christmas Crackers',
  description: 'Pull a barrage of crackers with the family. Win the big end of each one.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const act = () => {
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        pull(state);
      }
    };
    const onDown = () => act();
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return;
      event.preventDefault();
      act();
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't snap every cracker at once.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(christmasCrackers.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  },
};

export default christmasCrackers;
