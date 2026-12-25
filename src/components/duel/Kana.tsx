/** ゴ and ド for menace, オ and ラ for the battle cry: drawn as pixels like everything else in town (and so no Japanese font is needed). */
const KANA = {
  GO: [
    '.........#.#',
    '.........#.#',
    '#########...',
    '#########...',
    '.......##...',
    '.......##...',
    '.......##...',
    '.......##...',
    '#########...',
    '#########...',
  ],
  DO: [
    '##....#.#',
    '##....#.#',
    '##.......',
    '####.....',
    '######...',
    '##..###..',
    '##...##..',
    '##.......',
    '##.......',
    '##.......',
  ],
  O: [
    '......##..',
    '......##..',
    '##########',
    '##########',
    '.....###..',
    '....####..',
    '...##.##..',
    '..##..##..',
    '###...##..',
    '#....###..',
  ],
  RA: [
    '.#######..',
    '.#######..',
    '..........',
    '##########',
    '##########',
    '.......##.',
    '.......##.',
    '......##..',
    '....###...',
    '.####.....',
  ],
};

const INKS = {
  menace: ['#4a1fb8', '#3f7bf0', '#bfe6ff'],
  fury: ['#d90429', '#ff8c1a', '#fff3a8'],
};

export function Kana({ name, ink = 'menace' }: { name: keyof typeof KANA; ink?: keyof typeof INKS }) {
  const rows = KANA[name];
  const [top, middle, bottom] = INKS[ink];
  const path = rows
    .flatMap((row, y) => [...row.matchAll(/#+/g)].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`))
    .join('');
  return (
    <svg viewBox={`-1 -1 ${rows[0].length + 2} ${rows.length + 2}`} className="block h-full w-auto overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={`kana-${ink}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="0.55" stopColor={middle} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <path d={path} fill="#000" stroke="#000" strokeWidth="1.3" />
      <path d={path} fill={`url(#kana-${ink})`} />
    </svg>
  );
}
