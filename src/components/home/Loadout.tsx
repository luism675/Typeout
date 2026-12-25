'use client';

import { useEffect, useState } from 'react';
import { PANEL } from '@/components/stage/HudPieces';
import { useLoadoutStore } from '@/features/loadout/useLoadoutStore';
import { getWeapon, levelPower, MAX_LEVEL, upgradePrice, WEAPONS, type Weapon } from '@/features/loadout/weapons';
import { useLanguageStore } from '@/features/settings/useLanguageStore';
import type { Ability } from '@/features/showdown/strike';
import { getStand, STANDS } from '@/features/stand/stands';

const ACTION = 'w-full cursor-pointer border-3 border-black px-3 py-2 text-sm font-black uppercase text-white shadow-[3px_3px_0px_0px_#000] disabled:cursor-not-allowed disabled:bg-[#8d8069] disabled:shadow-none';

function Meter({ label, share }: { label: string; share: number }) {
  return (
    <div className="flex items-center gap-2 text-[11px] font-black uppercase">
      <span className="w-20">{label}</span>
      <span className="relative h-3 flex-1 border-2 border-black bg-[#b9ab8c]">
        <span className="absolute inset-0 origin-left bg-[#C84B31] transition-transform duration-300" style={{ transform: `scaleX(${Math.min(1, share)})` }} />
      </span>
    </div>
  );
}

function AbilityCard({ tag, ability, spanish }: { tag: string; ability: Ability; spanish: boolean }) {
  const language = spanish ? 'ES' : 'EN';
  return (
    <div className="border-3 border-black bg-white px-3 py-2">
      <p className="text-sm font-black uppercase">
        <span className="mr-2 bg-black px-1.5 py-0.5 text-[10px] text-white">{tag}</span>
        {ability.name[language]}
      </p>
      <p className="mt-1 text-xs font-bold leading-snug text-[#7F4F24]">{ability.about[language]}</p>
      <p className="mt-1 text-[11px] font-black">
        {spanish ? 'Escribe' : 'Type'}: <span className="tracking-widest text-[#C84B31]">{ability.word[language]}</span>
      </p>
    </div>
  );
}

const weaponMeters = (weapon: Weapon, level: number, spanish: boolean) => [
  { label: spanish ? 'Daño' : 'Damage', share: (weapon.damage * levelPower(level)) / 3.8 },
  { label: spanish ? 'Cansa' : 'Tires', share: weapon.drain / 4 },
  { label: spanish ? 'Agarre' : 'Grip', share: 1 - weapon.jamMs / 700 },
];

/** Weapons and Stands to choose from, buy and improve. The player behind tries on whatever is looked at, and gives back what isn't owned on closing. */
export function Loadout({ onClose }: { onClose: () => void }) {
  const language = useLanguageStore((s) => s.language);
  const spanish = language === 'ES';
  const { gold, weaponId, standId, weapons, stands, trying, tryOn, takeWeapon, upgradeWeapon, takeStand } = useLoadoutStore();
  const [tab, setTab] = useState<'WEAPON' | 'STAND'>('WEAPON');
  useEffect(() => () => tryOn({}), [tryOn]);

  const weapon = getWeapon(trying.weaponId ?? weaponId);
  const level = weapons[weapon.id];
  const stand = getStand(trying.standId ?? standId);
  const standOwned = stands.includes(stand.id);

  const lack = (price: number) => (gold >= price ? '' : spanish ? ` · faltan ${price - gold}` : ` · ${price - gold} short`);

  return (
    <section
      aria-label={spanish ? 'Equipo' : 'Loadout'}
      className={`${PANEL} rise flex max-h-[62dvh] min-h-0 w-full flex-col self-end text-black sm:max-h-none sm:flex-1 sm:w-[25rem]`}
    >
      <div className="flex border-b-4 border-black" role="group">
        {([['WEAPON', spanish ? 'Armas' : 'Weapons'], ['STAND', 'Stands']] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-pressed={tab === id}
            className={`flex-1 cursor-pointer border-r-4 border-black py-2 text-sm font-black uppercase ${tab === id ? 'bg-[#C84B31] text-white' : 'bg-white hover:bg-gray-100'}`}
          >
            {label}
          </button>
        ))}
        <button onClick={onClose} aria-label={spanish ? 'Volver al menú' : 'Back to the menu'} className="cursor-pointer bg-black px-4 text-lg font-black text-white">
          ✕
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-2">
          {tab === 'WEAPON'
            ? WEAPONS.map((item) => (
                <Item
                  key={item.id}
                  name={item.name[language]}
                  note={weapons[item.id] ? `${spanish ? 'Nv.' : 'Lv.'} ${weapons[item.id]}` : `🪙 ${item.price}`}
                  seen={item.id === weapon.id}
                  equipped={item.id === weaponId}
                  owned={Boolean(weapons[item.id])}
                  onClick={() => {
                    tryOn({ ...trying, weaponId: item.id });
                    if (weapons[item.id]) takeWeapon(item.id);
                  }}
                />
              ))
            : STANDS.map((item) => (
                <Item
                  key={item.id}
                  name={item.name}
                  note={stands.includes(item.id) ? (spanish ? 'Tuyo' : 'Owned') : `🪙 ${item.price}`}
                  color={item.aura.spirit}
                  seen={item.id === stand.id}
                  equipped={item.id === standId}
                  owned={stands.includes(item.id)}
                  onClick={() => {
                    tryOn({ ...trying, standId: item.id });
                    if (stands.includes(item.id)) takeStand(item.id);
                  }}
                />
              ))}
        </ul>

        {tab === 'WEAPON' ? (
          <>
            <p className="text-xs font-bold leading-snug">{weapon.about[language]}</p>
            <div className="flex flex-col gap-1.5">
              {weaponMeters(weapon, level ?? 1, spanish).map((meter) => (
                <Meter key={meter.label} {...meter} />
              ))}
            </div>
            <AbilityCard tag={spanish ? 'Básica' : 'Basic'} ability={weapon.skill} spanish={spanish} />
            {!level ? (
              <button onClick={() => takeWeapon(weapon.id)} disabled={gold < weapon.price} className={`${ACTION} bg-[#2B9348]`}>
                {spanish ? 'Comprar' : 'Buy'} 🪙 {weapon.price}{lack(weapon.price)}
              </button>
            ) : level < MAX_LEVEL ? (
              <button onClick={() => upgradeWeapon(weapon.id)} disabled={gold < upgradePrice(level)} className={`${ACTION} bg-[#9a3dff]`}>
                {spanish ? 'Mejorar a Nv.' : 'Upgrade to Lv.'} {level + 1} 🪙 {upgradePrice(level)}{lack(upgradePrice(level))}
              </button>
            ) : (
              <p className="border-3 border-black bg-[#FFD166] py-2 text-center text-sm font-black uppercase">{spanish ? 'Nivel máximo' : 'Top level'}</p>
            )}
          </>
        ) : (
          <>
            <AbilityCard tag="Ulti" ability={stand.ultimate} spanish={spanish} />
            <div className="border-3 border-black bg-[#1d0a12] px-3 py-2 text-white">
              <p className="text-sm font-black uppercase">
                <span className="mr-2 bg-[#D90429] px-1.5 py-0.5 text-[10px]">Fatality</span>
                {stand.fatality.cry[language]}
              </p>
              <p className="mt-1 text-[11px] font-black">
                {spanish ? 'Escribe' : 'Type'}: <span className="tracking-widest text-[#FFD166]">{stand.fatality.word[language]}</span>
              </p>
            </div>
            {!standOwned && (
              <button onClick={() => takeStand(stand.id)} disabled={gold < stand.price} className={`${ACTION} bg-[#2B9348]`}>
                {spanish ? 'Comprar' : 'Buy'} 🪙 {stand.price}{lack(stand.price)}
              </button>
            )}
          </>
        )}
        <p className="text-[11px] font-bold text-[#7F4F24]">
          {spanish ? 'Tu equipo se usa en Showdown, y ahí también ganas el oro.' : 'Your loadout is used in Showdown, which is also where gold is won.'}
        </p>
      </div>
    </section>
  );
}

interface ItemProps {
  name: string;
  note: string;
  color?: string;
  seen: boolean;
  equipped: boolean;
  owned: boolean;
  onClick: () => void;
}

function Item({ name, note, color, seen, equipped, owned, onClick }: ItemProps) {
  return (
    <li className="flex">
      <button
        onClick={onClick}
        aria-pressed={seen}
        className={`relative flex w-full cursor-pointer flex-col border-3 border-black px-2 py-1.5 text-left ${seen ? 'outline-3 outline-[#C84B31]' : ''} ${owned ? 'bg-white' : 'bg-[#d8ccaa]'}`}
        style={color ? { borderLeft: `12px solid ${color}` } : undefined}
      >
        <span className="text-[11px] font-black uppercase leading-tight sm:text-xs">{name}</span>
        <span className="mt-0.5 text-[11px] font-bold text-[#7F4F24]">{note}</span>
        {equipped && <span aria-label="✓" className="absolute -right-1.5 -top-2 border-2 border-black bg-[#2B9348] px-1 text-[10px] font-black text-white">✓</span>}
      </button>
    </li>
  );
}
