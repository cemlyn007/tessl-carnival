# Christmas Crackers

Sit round the table with the family and pull a barrage of twelve Christmas
crackers, one after another. Every cracker is a tug of war, and whoever drags it
to their end gets the big end.

## How to play

- Click the game, or press space, as fast as you can. Each pull drags the
  cracker towards you.
- The family member on the other end pulls back the whole time, in surges. The
  meter under the table shows which way the cracker is going.
- The cracker bangs when it reaches either end. The next one starts a second
  later, with the next person round the table, and every cracker is pulled a
  little harder than the last.
- The round ends after twelve crackers. Click, or press space, on the game over
  screen to play another round.

## Scoring

- Each cracker you win scores 10 points, plus 5 for every cracker you won in a
  row just before it: 10, 15, 20 and so on.
- Losing a cracker scores nothing and resets the streak.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `pull`, `step`, `opponentFor`,
  `familyPull`, `scoreForWin`) and the `christmasCrackers` entry, the default
  export the midway finds.
- `game.test.ts`: tests for the game logic.
