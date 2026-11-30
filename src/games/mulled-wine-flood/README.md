# Mulled Wine Flood

The mulled wine has boiled over and is flooding the world. Help Santa climb a
tower of snowy blocks to stay above it, among the Christmas trees.

## How to play

- Hold the left and right arrow keys to run. Press space, or the up arrow, to
  jump. Santa can only jump while he is standing on a block, and he jumps up
  through blocks from below.
- The mulled wine rises the whole time. It starts slowly and gets faster and
  faster over the round's five minutes.
- The blocks are laid at random, and they get further apart, and narrower, as
  the round goes on. Every block is always in reach of a jump from the one
  below it.
- If the wine reaches Santa, the round is over. It also ends when the five
  minutes are up. Click, or press space, to start again.

## Scoring

- You score one point for every metre (10 pixels) of the highest point Santa
  reached.
- Outlast the flood for the full five minutes and you get 50 bonus points.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `step`, `jump`, `score`,
  `wineSpeed`, `spacing`, `nextBlock`) and the `mulledWineFlood` entry, the
  default export the midway finds.
- `game.test.ts`: tests for the game logic.
