# Snowball Fight

A crowd mills about in the snow across the field. Throw snowballs at them, and
watch everyone you hit throw one straight back at you.

## How to play

- Move the pointer to aim. You walk along the bottom of the field towards the
  pointer, at walking pace, so moving the pointer is also how you dodge.
- Click to throw a snowball at the pointer. You can have up to three snowballs
  in the air at once.
- Anyone you hit winds up, with a snowball in hand, and throws it back at where
  you are standing a moment later. They can't be hit again until they have
  thrown. Every return throw is a little faster than the one before.
- Each snowball that hits you costs one of your three lives.
- The round ends when you lose your last life or the 60 second clock runs out.
  Click on the game over screen to play another round.

## Scoring

- Hitting someone in the back row scores 30 points, the middle row 20 and the
  front row 10. People further back are smaller and walk faster, and someone in
  a nearer row can take a snowball meant for them.
- Getting hit scores nothing; it only costs a life.

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `throwSnowball`, `walkTo`, `step`,
  `returnSpeed`, `touches`) and the `snowballFight` entry, the default export
  the midway finds.
- `game.test.ts`: tests for the game logic.
