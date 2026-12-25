import { create } from 'zustand';
import { pickCovered, RIVALS } from '@/features/duel/rivals';
import { useDifficultyStore } from '@/features/duel/stores/useDifficultyStore';
import { getRival, useRivalStore } from '@/features/duel/stores/useRivalStore';
import { useWordPackStore } from '@/features/duel/stores/useWordPackStore';
import { getDrawMs } from '@/features/duel/timing';
import { getRandomWord } from '@/features/duel/utils/dictionary';
import { useLoadoutStore } from '@/features/loadout/useLoadoutStore';
import { getWeapon, levelPower } from '@/features/loadout/weapons';
import { useLanguageStore } from '@/features/settings/useLanguageStore';
import { getStand } from '@/features/stand/stands';
import { useStatsStore } from '@/features/stats/useStatsStore';
import {
  DAZE_BONUS, DAZE_SECONDS, FAILED_CHARGE, LOSER_GOLD, PLAYER_HEALTH, prize, REST_STAMINA, SKILL_LETTERS, STAMINA,
  staminaPerSecond, ULTIMATE_LETTERS, ULTIMATE_SCENE_SECONDS, wordDamage,
} from './rules';
import type { Strike } from './strike';

/** ULTIMATE and FINISHER are scenes; in FATALITY the rival is beaten and waits for the last word. */
export type ShowdownPhase = 'IDLE' | 'INTRO' | 'FIGHT' | 'ULTIMATE' | 'FATALITY' | 'FINISHER' | 'GAME_OVER';
export type AbilityKind = 'SKILL' | 'ULTIMATE';

/** Something that just hit someone, for the stage and the HUD to show. */
export interface Blow {
  id: number;
  by: 'WORD' | AbilityKind | 'RIVAL';
  hits: number;
  damage: number;
}

interface Timer {
  left: number;
  total: number;
}

interface Match {
  phase: ShowdownPhase;
  playerHp: number;
  playerMaxHp: number;
  rivalHp: number;
  rivalMaxHp: number;
  /** The rival attacks when it is full. Being hit takes it away. */
  stamina: number;
  /** Seconds left dazed, stopped in time and wounded. */
  daze: number;
  freeze: number;
  wound: { perSecond: number; left: number } | null;
  skillCharge: number;
  ultimateCharge: number;
  word: string;
  nextWord: string;
  /** Places in the word the rival has covered. */
  covered: number[];
  /** Whether the word in play was switched by the rival. */
  swapped: boolean;
  /** The ability being typed; the word it interrupted waits in `nextWord`. */
  casting: (Timer & { kind: AbilityKind }) | null;
  /** Seconds left of the ultimate's scene. */
  scene: number;
  fatalityTime: Timer;
  fatality: boolean;
  winner: 'PLAYER' | 'OPPONENT' | null;
  blow: Blow | null;
  /** Gold won, once it is over. */
  reward: number;
}

interface ShowdownState extends Match {
  start: () => void;
  /** Back to choosing a rival. */
  reset: () => void;
  beginFight: () => void;
  /** Moves the fight on by some seconds. */
  tick: (dt: number) => void;
  typeLetter: (index: number, correct: boolean) => void;
  finishWord: (wpm: number, streak: number) => void;
  /** Swaps the word for the ability's own; does nothing until it is loaded. */
  cast: (kind: AbilityKind) => void;
  endFinisher: () => void;
}

const EMPTY: Match = {
  phase: 'IDLE',
  playerHp: PLAYER_HEALTH, playerMaxHp: PLAYER_HEALTH, rivalHp: 1, rivalMaxHp: 1,
  stamina: REST_STAMINA, daze: 0, freeze: 0, wound: null,
  skillCharge: 0, ultimateCharge: 0,
  word: '', nextWord: '', covered: [], swapped: false,
  casting: null, scene: 0, fatalityTime: { left: 0, total: 1 }, fatality: false,
  winner: null, blow: null, reward: 0,
};

const currentRival = () => getRival(useRivalStore.getState().rivalId);
const currentWeapon = () => getWeapon(useLoadoutStore.getState().weaponId);
const currentStand = () => getStand(useLoadoutStore.getState().standId);
const weaponLevel = () => useLoadoutStore.getState().weapons[currentWeapon().id] ?? 1;

/** Words get longer as the rival gets desperate. */
function pickWord(rivalHpShare: number) {
  const difficulty = rivalHpShare > 0.65 ? 'EASY' : rivalHpShare > 0.25 ? 'MEDIUM' : 'HARD';
  return getRandomWord(difficulty, useLanguageStore.getState().language, useWordPackStore.getState().programming);
}

function deal(word: string) {
  // a cheat covers as much as in the second round of a duel
  return { word, covered: currentRival().tricks.includes('COVER') ? pickCovered(word, 2) : [], swapped: false };
}

/** Time to type the word of an ability, by the same measure as the outlaw's draw. */
function timeFor(word: string): Timer {
  const total = getDrawMs(word, 1, useDifficultyStore.getState().difficulty) / 1000;
  return { left: total, total };
}

let blows = 0;

export const useShowdownStore = create<ShowdownState>((set, get) => {
  const tireRival = (drain: number) => {
    const { stamina, daze } = get();
    if (daze > 0) return;
    const rest = Math.max(0, stamina - drain);
    set({ stamina: rest, daze: rest === 0 && drain > 0 ? DAZE_SECONDS : 0 });
  };

  /** Takes health from the rival; when there is none left, it is time for the last word. */
  const hurtRival = (damage: number) => {
    const { rivalHp } = get();
    const hp = Math.max(0, rivalHp - damage);
    if (hp === 0) {
      const word = currentStand().fatality.word[useLanguageStore.getState().language];
      set({ rivalHp: 0, phase: 'FATALITY', word, covered: [], swapped: false, casting: null, wound: null, freeze: 0, daze: 0, fatalityTime: timeFor(word) });
      return;
    }
    set({ rivalHp: hp });
  };

  const land = (kind: AbilityKind, { hits, damage, drain, wound, heal = 0, freeze = 0 }: Strike) => {
    const { daze, playerHp, playerMaxHp } = get();
    const power = (kind === 'SKILL' ? levelPower(weaponLevel()) : 1) * (daze > 0 ? DAZE_BONUS : 1);
    set({
      blow: { id: ++blows, by: kind, hits, damage: Math.round(damage * power) },
      playerHp: Math.min(playerMaxHp, playerHp + heal),
      ...(wound && { wound: { perSecond: (wound.damage * power) / wound.seconds, left: wound.seconds } }),
      ...(freeze && { freeze }),
    });
    tireRival(drain);
    hurtRival(damage * power);
  };

  const finish = (winner: 'PLAYER' | 'OPPONENT', fatality: boolean) => {
    const rival = currentRival();
    const won = winner === 'PLAYER';
    const reward = won ? prize(RIVALS.indexOf(rival), useDifficultyStore.getState().difficulty, fatality) : LOSER_GOLD;
    // without a last word there is no scene: the rival just drops
    set({ phase: won && !fatality ? 'GAME_OVER' : 'FINISHER', winner, fatality, reward, casting: null, freeze: 0 });
    useLoadoutStore.getState().earn(reward);
    useStatsStore.getState().recordShowdown(won, fatality);
    if (won) useRivalStore.getState().markBeaten(rival.id);
  };

  const attackPlayer = () => {
    const { playerHp, rivalHp, rivalMaxHp, casting } = get();
    const { showdown, tricks } = currentRival();
    const hp = Math.max(0, playerHp - showdown.damage);
    set({ playerHp: hp, stamina: REST_STAMINA, blow: { id: ++blows, by: 'RIVAL', hits: 1, damage: showdown.damage } });
    if (hp === 0) finish('OPPONENT', false);
    else if (tricks.includes('SWAP') && !casting) set({ ...deal(pickWord(rivalHp / rivalMaxHp)), swapped: true });
  };

  return {
    ...EMPTY,

    start: () => {
      const hp = PLAYER_HEALTH + currentWeapon().health;
      const { hp: rivalHp } = currentRival().showdown;
      set({ ...EMPTY, phase: 'INTRO', playerHp: hp, playerMaxHp: hp, rivalHp, rivalMaxHp: rivalHp });
    },

    reset: () => set(EMPTY),

    beginFight: () => {
      if (get().phase !== 'INTRO') return;
      set({ phase: 'FIGHT', ...deal(pickWord(1)), nextWord: pickWord(1) });
    },

    tick: (dt) => {
      const state = get();
      if (state.phase === 'ULTIMATE') {
        const scene = state.scene - dt;
        if (scene > 0) return set({ scene });
        set({ phase: 'FIGHT', scene: 0 });
        return land('ULTIMATE', currentStand().ultimate.strike);
      }
      if (state.phase === 'FATALITY') {
        const left = state.fatalityTime.left - dt;
        if (left > 0) return set({ fatalityTime: { ...state.fatalityTime, left } });
        return finish('PLAYER', false);
      }
      if (state.phase !== 'FIGHT') return;

      if (state.casting) {
        const left = state.casting.left - dt;
        if (left > 0) set({ casting: { ...state.casting, left } });
        else {
          const lost = state.casting.kind === 'SKILL' ? { skillCharge: SKILL_LETTERS * FAILED_CHARGE } : { ultimateCharge: ULTIMATE_LETTERS * FAILED_CHARGE };
          set({ casting: null, ...lost, ...deal(state.nextWord), nextWord: pickWord(state.rivalHp / state.rivalMaxHp) });
        }
      }
      if (state.wound) {
        const { perSecond, left } = state.wound;
        set({ wound: left > dt ? { perSecond, left: left - dt } : null });
        hurtRival(perSecond * Math.min(dt, left));
        if (get().phase !== 'FIGHT') return;
      }
      if (state.freeze > 0) return set({ freeze: Math.max(0, state.freeze - dt) });
      if (state.daze > 0) {
        const daze = Math.max(0, state.daze - dt);
        return set({ daze, stamina: daze === 0 ? REST_STAMINA : 0 });
      }
      const stamina = state.stamina + staminaPerSecond(currentRival().showdown.restSeconds, useDifficultyStore.getState().difficulty) * dt;
      if (stamina < STAMINA) set({ stamina });
      else attackPlayer();
    },

    typeLetter: (index, correct) => {
      const { word, covered, skillCharge, ultimateCharge, casting, phase } = get();
      useStatsStore.getState().recordLetter(word[index], correct);
      if (!correct) set({ covered: covered.filter((place) => place !== index) });
      else if (phase === 'FIGHT') {
        // every letter wears the rival down, not only finished words: it is speed that holds the attack back
        tireRival(currentWeapon().drain);
        if (!casting) set({ skillCharge: Math.min(SKILL_LETTERS, skillCharge + 1), ultimateCharge: Math.min(ULTIMATE_LETTERS, ultimateCharge + 1) });
      }
    },

    finishWord: (wpm, streak) => {
      const { phase, casting, word, nextWord, daze, rivalHp, rivalMaxHp } = get();
      if (phase === 'FATALITY') return finish('PLAYER', true);
      if (phase !== 'FIGHT') return;
      const following = { ...deal(nextWord), nextWord: pickWord(rivalHp / rivalMaxHp) };

      if (casting?.kind === 'ULTIMATE') {
        set({ ...following, casting: null, ultimateCharge: 0, phase: 'ULTIMATE', scene: ULTIMATE_SCENE_SECONDS });
      } else if (casting) {
        set({ ...following, casting: null, skillCharge: 0 });
        land('SKILL', currentWeapon().skill.strike);
      } else {
        useStatsStore.getState().recordWord(word, wpm, streak);
        const weapon = currentWeapon();
        const damage = wordDamage(weapon, weaponLevel(), word.length, streak) * (daze > 0 ? DAZE_BONUS : 1);
        set({ ...following, blow: { id: ++blows, by: 'WORD', hits: 1, damage: Math.round(damage) } });
        hurtRival(damage);
      }
    },

    cast: (kind) => {
      const { phase, casting, skillCharge, ultimateCharge, word } = get();
      const ready = kind === 'SKILL' ? skillCharge >= SKILL_LETTERS : ultimateCharge >= ULTIMATE_LETTERS;
      if (phase !== 'FIGHT' || casting || !ready) return;
      const ability = kind === 'SKILL' ? currentWeapon().skill : currentStand().ultimate;
      const spell = ability.word[useLanguageStore.getState().language];
      set({ casting: { kind, ...timeFor(spell) }, word: spell, nextWord: word, covered: [], swapped: false });
    },

    endFinisher: () => {
      if (get().phase === 'FINISHER') set({ phase: 'GAME_OVER' });
    },
  };
});
