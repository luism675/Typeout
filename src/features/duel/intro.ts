import type { SupportedLanguage } from './utils/dictionary';

export type ShotKind = 'RIVAL_BACK' | 'PLAYER_BACK' | 'PLAYER_SPIRIT' | 'RIVAL_SPIRIT' | 'FACE_OFF' | 'PLAYER_RUSH';

export type Script = { kind: ShotKind; seconds: number }[];

interface RoundIntro {
  /** Cut to the narrator's voice: the second half of every line starts a little over two seconds in. */
  shots: Script;
  /** Which menacing sound is written across the screen: ゴ or ド. */
  kana: 'GO' | 'DO';
  /** What the narrator says in Japanese, for the subtitles. */
  line: Record<SupportedLanguage, string>;
}

const ROUND_INTROS: RoundIntro[] = [
  {
    shots: [{ kind: 'RIVAL_BACK', seconds: 2.1 }, { kind: 'PLAYER_SPIRIT', seconds: 1.6 }, { kind: 'RIVAL_SPIRIT', seconds: 3 }], // long enough to read who the rival is
    kana: 'DO',
    line: { ES: '¡En este pueblo sobra un pistolero!', EN: 'This town has no need for two gunmen!' },
  },
  {
    shots: [{ kind: 'RIVAL_SPIRIT', seconds: 2.2 }, { kind: 'FACE_OFF', seconds: 2 }],
    kana: 'GO',
    line: { ES: '¡Así que sigues en pie!', EN: "So you're still standing!" },
  },
  {
    shots: [{ kind: 'PLAYER_BACK', seconds: 2.2 }, { kind: 'PLAYER_SPIRIT', seconds: 2.5 }],
    kana: 'DO',
    line: { ES: '¡El gatillo nunca miente!', EN: 'A trigger never lies!' },
  },
  {
    shots: [{ kind: 'FACE_OFF', seconds: 2.2 }, { kind: 'RIVAL_SPIRIT', seconds: 3.1 }],
    kana: 'GO',
    line: { ES: 'El sol se pone… ¡y tu suerte también!', EN: 'The sun is setting… and so is your luck!' },
  },
  {
    shots: [{ kind: 'PLAYER_SPIRIT', seconds: 1 }, { kind: 'RIVAL_SPIRIT', seconds: 1 }, { kind: 'FACE_OFF', seconds: 2.7 }],
    kana: 'GO',
    line: { ES: '¡Este disparo lo decide todo!', EN: 'This one shot decides everything!' },
  },
];

export const getRoundIntro = (round: number) => ROUND_INTROS[Math.min(round, ROUND_INTROS.length) - 1];

export const getIntroSeconds = (round: number) => getRoundIntro(round).shots.reduce((sum, shot) => sum + shot.seconds, 0);
