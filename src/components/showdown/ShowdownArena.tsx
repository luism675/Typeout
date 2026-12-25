'use client';

import { useEffect, useState } from 'react';
import { DuelFinisher } from '@/components/duel/DuelFinisher';
import { DuelIntro } from '@/components/duel/DuelIntro';
import { RivalPicker } from '@/components/duel/RivalPicker';
import { AbilityButton, HealthBar, TimeBar } from '@/components/showdown/ShowdownHud';
import { BIG_BUTTON, MenuButton, PANEL, SMALL_BUTTON } from '@/components/stage/HudPieces';
import { SWAP_GRACE, useTypingEngine } from '@/features/duel/hooks/useTypingEngine';
import { getNextRival, getRival, useRivalStore } from '@/features/duel/stores/useRivalStore';
import { useLoadoutStore } from '@/features/loadout/useLoadoutStore';
import { getWeapon } from '@/features/loadout/weapons';
import { useLanguageStore } from '@/features/settings/useLanguageStore';
import { SKILL_LETTERS, STAMINA, ULTIMATE_LETTERS } from '@/features/showdown/rules';
import { useShowdownLoop } from '@/features/showdown/useShowdownLoop';
import { useShowdownStore } from '@/features/showdown/useShowdownStore';
import { audio } from '@/features/stage/audio';
import { getStand } from '@/features/stand/stands';

export function ShowdownArena({ onExit }: { onExit: () => void }) {
  const state = useShowdownStore();
  const { phase, word, casting, blow, winner, start, reset, cast, typeLetter, finishWord } = state;
  const { rivalId, chooseRival } = useRivalStore();
  const { weaponId, standId } = useLoadoutStore();
  const language = useLanguageStore((s) => s.language);
  const spanish = language === 'ES';
  const [paused, setPaused] = useState(false);

  const rival = getRival(rivalId);
  const nextRival = winner === 'PLAYER' ? getNextRival(rival.id) : undefined;
  const weapon = getWeapon(weaponId);
  const stand = getStand(standId);
  const typing = phase === 'FIGHT' || phase === 'FATALITY';

  useShowdownLoop(paused);

  const { typedInput, isJammed, combo } = useTypingEngine({
    targetWord: word,
    isDuelActive: typing && !paused,
    jamMs: weapon.jamMs,
    // words follow one another here, so only one the rival has switched needs a moment
    graceMs: state.swapped ? SWAP_GRACE : 0,
    onSuccess: ({ wpm, combo: streak }) => finishWord(wpm, streak),
    onHit: (index) => typeLetter(index, true),
    onMismatch: (index) => {
      typeLetter(index, false);
      audio.play('jam', { gain: 0.9 });
    },
  });

  useEffect(() => {
    if (typedInput.length > 0) audio.play('tick', { gain: 0.6, rate: 0.95 + typedInput.length * 0.05 });
  }, [typedInput.length]);

  useEffect(() => {
    if (!typing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === 'Escape') setPaused((on) => !on);
      else if (paused) return;
      else if (event.key === '1') cast('SKILL');
      else if (event.key === '2' || event.key === ' ') cast('ULTIMATE');
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [typing, paused, cast]);

  const fighting = typing || phase === 'ULTIMATE';
  const hud = fighting || phase === 'GAME_OVER';
  const ability = casting && (casting.kind === 'SKILL' ? weapon.skill : stand.ultimate);
  const status =
    phase === 'FATALITY' ? null
    : state.freeze > 0 ? { text: spanish ? '¡Tiempo detenido!' : 'Time stopped!', color: '#8ef6ff' }
    : state.daze > 0 ? { text: spanish ? '¡Aturdido! +50% de daño' : 'Dazed! +50% damage', color: '#FFD166' }
    : null;

  return (
    <div className="flex w-full flex-1 flex-col items-center justify-between px-3 pb-6 pt-3 font-mono sm:px-6 sm:pb-9">
      <div className={`letterbox top-0 ${fighting ? '' : '-translate-y-full'}`} />
      <div className={`letterbox bottom-0 ${fighting ? '' : 'translate-y-full'}`} />

      <header className={`relative flex w-full items-start justify-between gap-2 sm:gap-4 ${phase === 'IDLE' || hud ? '' : 'opacity-0'}`}>
        {hud ? (
          <HealthBar name={spanish ? 'Tú' : 'You'} hp={state.playerHp} max={state.playerMaxHp} blow={blow?.by === 'RIVAL' ? blow : null} />
        ) : (
          <span className="flex-1" />
        )}
        <MenuButton onClick={fighting ? () => setPaused(true) : onExit} label={fighting ? (spanish ? 'Pausa' : 'Pause') : undefined} />
        {hud ? (
          <HealthBar name={rival.name} hp={state.rivalHp} max={state.rivalMaxHp} blow={blow && blow.by !== 'RIVAL' ? blow : null} alignRight>
            <TimeBar
              label={spanish ? 'Estamina' : 'Stamina'}
              share={state.stamina / STAMINA}
              color={state.freeze > 0 ? '#8ef6ff' : state.stamina > 70 ? '#D90429' : '#FFB627'}
            />
            {status && (
              <p className="mt-1 border-2 border-black px-1 text-center text-[10px] font-black uppercase sm:text-xs" style={{ backgroundColor: status.color }}>
                {status.text}
              </p>
            )}
          </HealthBar>
        ) : (
          <span className="flex-1" />
        )}
      </header>

      {phase === 'INTRO' && <DuelIntro round={1} maxRounds={5} rival={rival} language={language} onSkip={state.beginFight} />}
      {phase === 'FINISHER' && winner && <DuelFinisher winner={winner} cry={stand.fatality.cry[language]} rush={stand.id === 'star'} onSkip={state.endFinisher} />}

      {phase === 'ULTIMATE' && (
        <div className="pointer-events-none absolute inset-0 flex items-end justify-center overflow-hidden pb-[12vh]">
          <div className="cut-flash" />
          <h2
            className="round-title border-4 border-black px-6 py-1 text-3xl font-black uppercase italic text-white shadow-[7px_7px_0px_0px_#000] [text-shadow:2px_2px_0_#000,-2px_2px_0_#000,2px_-2px_0_#000,-2px_-2px_0_#000] sm:text-6xl"
            style={{ backgroundColor: stand.aura.edge }}
          >
            {stand.name}: {stand.ultimate.name[language]}
          </h2>
        </div>
      )}

      {phase === 'FATALITY' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-40">
          <span className="stamp text-6xl font-black uppercase italic text-[#D90429] [text-shadow:5px_5px_0_#000,-2px_-2px_0_#000] sm:text-8xl">{spanish ? '¡Acábalo!' : 'Finish him!'}</span>
        </div>
      )}

      <div className="w-full max-w-2xl">
        {phase === 'IDLE' && (
          <div className="flex flex-col gap-3">
            <RivalPicker language={language} />
            <button onClick={start} className={`${BIG_BUTTON} bg-[#C84B31]`}>
              {spanish ? 'Pelear' : 'Fight'}
            </button>
            <p className="text-center text-xs font-bold text-white [text-shadow:1px_1px_0_#000,0_0_6px_#000] sm:text-sm">
              {spanish
                ? 'Cada palabra hiere al rival y le quita estamina: si la llena, te ataca. Con una habilidad cargada pulsa 1 o 2 y escribe su palabra.'
                : 'Every word hurts the rival and takes their stamina: when it fills up, they attack. With an ability loaded, press 1 or 2 and type its word.'}
            </p>
          </div>
        )}

        {typing && (
          <div className="flex flex-col gap-3">
            <div
              className={`border-4 border-black p-3 text-center text-black shadow-[8px_8px_0px_0px_rgba(0,0,0,0.85)] sm:p-5 ${isJammed ? 'jammed' : ''} ${
                phase === 'FATALITY' ? 'bg-[#ffd9d9]' : ability ? 'bg-[#efe0ff]' : 'bg-white'
              }`}
            >
              <p className={`mb-2 text-xs font-black uppercase tracking-wider sm:text-sm ${isJammed || phase === 'FATALITY' ? 'text-[#D90429]' : 'text-[#7F4F24]'}`}>
                {isJammed ? (spanish ? '¡Atascado!' : 'Jammed!')
                  : phase === 'FATALITY' ? 'Fatality'
                  : ability ? ability.name[language]
                  : state.swapped ? (spanish ? '¡Te cambió la palabra!' : 'Switched! New word:')
                  : combo > 1 ? `${combo}x ${spanish ? 'sin fallos' : 'streak'}`
                  : spanish ? '¡Escribe!' : 'Type!'}
              </p>
              {phase === 'FATALITY' && <TimeBar share={state.fatalityTime.left / state.fatalityTime.total} color="#D90429" />}
              {casting && <TimeBar share={casting.left / casting.total} color="#9a3dff" />}
              <div
                className="mt-1 whitespace-nowrap font-black tracking-widest"
                style={{ fontSize: `min(3.5rem, calc(min(100vw - 5rem, 38rem) / ${word.length * 0.72}))`, lineHeight: 1.1 }}
              >
                {word.split('').map((char, index) => (
                  <span
                    key={`${word}-${index}`}
                    className={`relative inline-block ${
                      index < typedInput.length ? 'letter-hit text-[#2B9348]' : index === typedInput.length ? 'text-black underline decoration-[#C84B31] decoration-6' : 'text-gray-500'
                    }`}
                  >
                    {char}
                    {state.covered.includes(index) && index >= typedInput.length && state.freeze === 0 && (
                      <span className="letter-cover absolute inset-x-[4%] inset-y-[8%] border-2 border-black" style={{ backgroundColor: rival.aura.edge }} />
                    )}
                  </span>
                ))}
              </div>
              {phase === 'FIGHT' && <p className="mt-2 text-xs font-black tracking-widest text-gray-500 sm:text-sm">→ {state.nextWord}</p>}
            </div>
            {phase === 'FIGHT' && (
              <div className="grid grid-cols-2 gap-3">
                <AbilityButton hotkey="1" name={weapon.skill.name[language]} charge={state.skillCharge / SKILL_LETTERS} color="#C84B31" busy={Boolean(casting)} onCast={() => cast('SKILL')} />
                <AbilityButton hotkey="2" name={stand.ultimate.name[language]} charge={state.ultimateCharge / ULTIMATE_LETTERS} color="#9a3dff" busy={Boolean(casting)} onCast={() => cast('ULTIMATE')} />
              </div>
            )}
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className={`${PANEL} rise-late p-4 text-center text-black sm:p-6`}>
            <h2 className="text-3xl font-black uppercase sm:text-4xl">
              {state.fatality ? 'Fatality!' : winner === 'PLAYER' ? (spanish ? '¡Victoria!' : 'Victory!') : spanish ? 'Mordiste el polvo' : 'You bit the dust'}
            </h2>
            <p className="mb-4 mt-1 text-lg font-black text-[#7F4F24]">
              +{state.reward} 🪙 {state.fatality && <span className="text-sm">({spanish ? 'bono de fatality' : 'fatality bonus'} +50%)</span>}
            </p>
            {nextRival ? (
              <button
                onClick={() => {
                  chooseRival(nextRival.id);
                  start();
                }}
                className={`${BIG_BUTTON} bg-[#C84B31]`}
              >
                {spanish ? 'Contra' : 'Face'} {nextRival.name}
              </button>
            ) : (
              <button onClick={start} className={`${BIG_BUTTON} bg-[#2B9348]`}>
                {winner === 'PLAYER' ? (spanish ? 'Otra vez' : 'Play again') : spanish ? 'Revancha' : 'Rematch'}
              </button>
            )}
            <div className="mt-4 flex gap-3">
              <button onClick={reset} className={SMALL_BUTTON}>{spanish ? 'Rivales' : 'Rivals'}</button>
              <button onClick={onExit} className={SMALL_BUTTON}>{spanish ? 'Menú y equipo' : 'Menu and loadout'}</button>
            </div>
          </div>
        )}
      </div>

      {paused && fighting && (
        <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div role="dialog" aria-label={spanish ? 'Pausa' : 'Paused'} className={`${PANEL} flex w-full max-w-sm flex-col gap-4 p-6 text-center text-black`}>
            <h2 className="text-3xl font-black uppercase">{spanish ? 'Pausa' : 'Paused'}</h2>
            <button autoFocus onClick={() => setPaused(false)} className={`${BIG_BUTTON} bg-[#2B9348]`}>{spanish ? 'Seguir' : 'Resume'}</button>
            <button onClick={onExit} className={SMALL_BUTTON}>{spanish ? 'Abandonar' : 'Give up'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
