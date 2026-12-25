/** Clean letters it takes to fill the Stand: in a duel, by about the third round, in the horde, every six or seven outlaws. */
export const STAND_LETTERS = { DUEL: 10, HORDE: 40 };

/** How long a full Stand holds time still. */
export const TIME_STOP_SECONDS = 1;

/** Clean typing charges it and a mistake empties it, unless it is already full: a full one waits to be used. */
export const chargeStand = (charge: number, letters: number, full: number) => Math.min(full, charge + letters);
export const breakStand = (charge: number, full: number) => (charge >= full ? charge : 0);
