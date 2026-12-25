# Typeout

> **Wild West Quickdraw Typing Duels & Defense Game**  
> Built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Zustand**.

Typeout is a high-speed arcade typing game set in the Wild West, merging **Neo-Brutalist** aesthetics with classic **Pixel Art**. It features zero-latency keyboard capture and three distinct game modes designed to test typing speed, peripheral vision, and ergonomic dexterity.

---

## Game Modes

The menu offers three modes: **Showdown**, **Quickdraw** and **Horde**. **Settings** holds what they share: language, difficulty (Showdown and Quickdraw) and the programming words.

### 1. 1v1 Quickdraw Duel

Every round opens with a short manga-style intro (click, `Space`, `Enter` or `Escape` skips it).

A high-stakes, time-attack duel against an outlaw bot.
* **Tension Phase:** A bold **1, 2, 3** countdown builds suspense before the prompt appears.
* **Draw & Shoot:** The player must type the target word before the outlaw shoots. The time depends on the length of the word, with a margin to read it, and every round asks for more speed.
* **Difficulty:** EASY, NORMAL or HARD sets how fast the outlaw is.
* **Watch the Draw:** The outlaw's hand moves to the gun little by little, in time with the gauge over the word.
* **Five Rivals:** Beat one to unlock the next. Each has a name, colours, a line and a Stand: Jack Calavera (no tricks), Rayo Ruiz (fastest draw), Doña Niebla (covers letters), Tahúr Vega (switches the word mid-draw) and El Enterrador (all of it).
* **Finisher:** On the deciding shot time stops. Win and your Stand strikes with an "ORA ORA" rush; lose and it is *To Be Continued* (skippable like the intro).
* **Ergonomic Progression:** Words scale from rhythmic Home-Row clusters (*casa, facha, salad*) to complex pentavocalic words (*secuoya, murcielago, quickdraw*).
* **Misfire Penalty:** Typing an incorrect key causes a gun jam lockout.

Each round is fought later in the day:

| Round 1: Afternoon | Round 3: Sunset | Round 5: Night |
| :---: | :---: | :---: |
| ![Duel in the afternoon](./public/screenshots/duel_afternoon.png) | ![Duel at sunset](./public/screenshots/duel_sunset.png) | ![Duel at night](./public/screenshots/duel_night.png) |

---

### 2. Horde Defense (Last Stand)
Inspired by tower defense mechanics (*Plants vs. Zombies* and *Typer Shark*).
* **Positional Defense:** The cowboy defender stands on the left holding the line.
* **3-Lane March:** Outlaws approach in 3 distinct horizontal lanes to prevent overlapping bubbles.
* **Active Prefix Highlighting:** As you type, matching enemy word bubbles dynamically highlight and elevate in z-index.
* **Enter to Shoot:** Press <kbd>ENTER</kbd> to eliminate the targeted outlaw before they breach your barrier line.

The day goes by as your score grows, and night has fully fallen at 3500 points:

| Afternoon | Sunset | Night |
| :---: | :---: | :---: |
| ![Horde in the afternoon](./public/screenshots/horde_afternoon.png) | ![Horde at sunset](./public/screenshots/horde_sunset.png) | ![Horde at night](./public/screenshots/horde_night.png) |

---

## Records

The **RECORDS** button shows best speed, accuracy, best streak, duels won, horde record and the letters you miss most. They are saved in the browser. Speed only counts duel words of 5 letters or more.

---

## Times of Day

The town is a lit 3D pixel-art street whose sky, sunlight, shadows, clouds, lamps and stars change with the progress of the match. Both modes keep their original rules.

| Duel round | Hour |
| :---: | :--- |
| 1 | Bright afternoon |
| 2 | Golden hour |
| 3 | Sunset |
| 4 | Dusk, lamps lit |
| 5 | Moonlit night |

---

## Architectural Highlights

* **Decoupled Input Pipeline:** Keyboard events are captured at the window level using custom hooks (`useTypingEngine`), avoiding heavy React reconciliation cycles on high-frequency keystrokes (8-12 keys/sec).
* **Deterministic FSM (Finite State Machine):** Game loops are modeled as explicit states (`IDLE`, `INTRO`, `STANDOFF`, `DRAW`, `RESOLUTION`, `FINISHER`, `GAME_OVER`) via **Zustand**, preventing invalid transitions and race conditions.
* **Typing Ergonomics Engine:** Dictionaries (English and Spanish) are categorized by physical finger travel, Home-Row dominance, and alternating hand balance. Tildes and dead-keys are omitted to preserve rapid input cadence.
* **Lane Pacing & Depth Sorting:** Horde enemies are spawned dynamically across 3 parallel tracks with proximity checks, guaranteeing that word bubbles never obscure active targets.

---

## Tech Stack

* **Framework:** Next.js (App Router, Turbopack)
* **Language:** TypeScript
* **State Management:** Zustand
* **Styling:** Tailwind CSS (Neo-Brutalist design: hard drop shadows, thick black borders, desert earth tones)
* **3D Stage:** three.js, with the original 2D pixel-art sprites turned into voxels

---

## Project Structure

```text
src/
├── app/
│   ├── layout.tsx                   # Global shell and typography
│   └── page.tsx                     # Main game arena & mode switcher
├── components/
│   ├── duel/
│   │   └── DuelArena.tsx            # 1v1 Quickdraw duel UI & controls
│   ├── horde/
│   │   └── HordeArena.tsx           # Multi-lane horde defense arena
│   ├── home/                        # Title, menu, loadout and settings
│   ├── showdown/                    # Showdown arena & HUD
│   └── stage/
│       ├── GameStage.tsx            # 3D town behind every mode
│       └── HudPieces.tsx            # Shared HUD elements
├── features/
│   ├── duel/
│   │   ├── hooks/
│   │   │   ├── useTypingEngine.ts   # Zero-latency keyboard engine
│   │   │   └── useDuelDirector.ts   # AI opponent reaction timers & countdown
│   │   ├── stores/
│   │   │   └── useDuelStore.ts      # 1v1 Duel Zustand store (FSM)
│   │   └── utils/
│   │       └── dictionary.ts        # Word banks (EN/ES) indexed by finger travel
│   ├── horde/
│   │   ├── hooks/
│   │   │   └── useHordeLoop.ts      # Horde physics & spawn requestAnimationFrame loop
│   │   └── stores/
│   │       └── useHordeStore.ts     # Horde defense state & lane manager
│   ├── loadout/                     # Weapons, gold and what the player wears or tries on
│   ├── settings/                    # Language
│   ├── showdown/                    # Showdown store, loop and rules
│   ├── stage/                       # three.js scene, atmosphere, effects and audio
│   ├── stand/                       # Stands and the Stand gauge
│   └── stats/                       # Player records
└── public/
    ├── assets/                      # Sprites and audio
    └── screenshots/                 # Images used in this README
```

---

## Getting Started

### Prerequisites
* Node.js 18+ (tested on Node 26)
* pnpm (recommended), npm, or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/typeout.git
cd typeout

# Install dependencies
pnpm install

# Start development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
pnpm build
pnpm start
```

---

## Showdown

A fight with health bars, stamina and a loadout (weapon + Stand), chosen from the menu.

* **Words** hurt the rival; every right letter takes stamina from them. When their stamina fills up they attack; when it runs out they are dazed and take 50% more damage.
* **Abilities:** `1` is the weapon's basic skill and `2` (or space) the Stand's ultimate. Once loaded, press the key and type the ability's own word in time.
* **Fatality:** with the rival beaten, type the Stand's last word before the time runs out for 50% more gold.
* **Gold** buys weapons and Stands, and upgrades weapons up to level 5.
* **Try before you buy:** in the loadout, touching a weapon or a Stand puts it on your cowboy right away, owned or not. Closing the panel gives back what you didn't buy; nothing tried on is saved or taken into a fight.

Weapons live in `features/loadout/weapons.ts`, Stands in `features/stand/stands.ts`, the numbers of the fight in `features/showdown/rules.ts`, and each rival's strength in `features/duel/rivals.ts`.

## Asset Credits

* 2D Western pixel art character sprites, backgrounds, and scenery assets by [Rudy Faile & Artists (Fiverr)](https://rudyfaile.com/2020/06/30/free-game-assets/).
* Music: "Western Streets" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Converted to MP3.
* Explosion (`boom.mp3`) and thrown blade (`blade.mp3`) by [Kenney](https://kenney.nl), CC0 1.0, from Patch's asset library. Converted to MP3.
* Duel theme, round-intro effects and the Japanese narrator (voice "Yamato") generated with [ElevenLabs](https://elevenlabs.io).
* Bell: Kenney, Impact Sounds (CC0).
* "ORA ORA" battle cry (voice "Papa Ji", pitched down) and time-stop effect: generated with ElevenLabs.
* Gunshots, foley, ambience and stings: generated with ElevenLabs Sound Effects.

## 3D Stage

`src/features/stage` draws the town with three.js. It only listens to the Zustand stores; game rules stay in `features/duel` and `features/horde`.

* `mangaStage.ts` stages the manga-style intro of every duel round and the final rush (shots, fighting spirits, speed lines); the script for each round is in `features/duel/intro.ts` and the lettering in `components/duel/DuelIntro.tsx`.
* The outlaw's speed by difficulty is in `features/duel/timing.ts`, and the timing of the finisher in `features/duel/finisher.ts`.
* The rivals (names, colours, tricks, speed) are in `features/duel/rivals.ts`; the player's records are kept by `features/stats/useStatsStore.ts`.
* The Stand gauge (what fills it, how long it stops time) is in `features/stand/stand.ts`. In a duel it holds the outlaw's draw; in the horde everyone on screen falls when time runs again.
* `voxelCowboy.ts` turns each frame of the original sprites (`spriteFrames.json`) into voxels.
* `pixelTextures.ts` draws every surface in code, with a normal map so the pixel art catches the light.
* `atmosphere.ts` moves the hour from afternoon to night as the match advances.
* `postprocessing.ts` adds glow, light shafts and colour, and lowers the resolution by itself on slower GPUs.
