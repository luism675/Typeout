/**
 * The shot that settles the match, in seconds. Time stops with the bullet in the air, and then either the
 * player's Stand gets its say, or the player goes down until the picture itself stops: to be continued.
 */
export const FINISHER = {
  PLAYER: { freeze: 0.9, rush: 2.2, fall: 0.8 },
  OPPONENT: { freeze: 0.8, fall: 1.1, hold: 2.4 },
};

export const getFinisherSeconds = (winner: 'PLAYER' | 'OPPONENT') =>
  Object.values(FINISHER[winner]).reduce((sum, seconds) => sum + seconds, 0);
