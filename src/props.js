// Decorative scenery for the shop floor, drawn as SVG.
// Seeded so the shop looks the same on every visit and after every resize.

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const CLOTH = ['#b9774b', '#2f4b3d', '#d8c7a8', '#1f2a3a', '#8e3b2e', '#c9a35a', '#6b7c8f', '#efe6d4', '#3d3a36', '#a8644a'];

const hanger = (x) =>
  `<path d="M${x} 21c0-7 6-7 6-2" fill="none" stroke="#7d6a50" stroke-width="2.2" stroke-linecap="round"/>` +
  `<path d="M${x - 21} 35 ${x} 24l21 11" fill="none" stroke="#8b6b45" stroke-width="3" stroke-linejoin="round"/>`;

function garment(x, type, color, rnd) {
  const shade = 'rgba(0,0,0,.18)';
  switch (type) {
    case 'coat': {
      const len = 175 + rnd() * 25;
      return (
        `<path d="M${x - 21} 33 ${x - 30} 70 ${x - 28} ${len - 40} ${x - 22} ${len - 40} ${x - 24} ${len}h48l-2-${40}h6l-2-${len - 110} -9-37-9 4-6 30-6-30z" fill="${color}"/>` +
        `<path d="M${x} 37v${len - 37}" stroke="${shade}" stroke-width="2"/>`
      );
    }
    case 'dress':
      return (
        `<path d="M${x - 13} 33 ${x - 11} 82 ${x - 30} 172h60L${x + 11} 82l2-49-13 6z" fill="${color}"/>` +
        `<path d="M${x - 11} 82h22" stroke="${shade}" stroke-width="3"/>`
      );
    case 'knit':
      return (
        `<path d="M${x - 22} 33 ${x - 34} 98h10l5-34v54h44V64l5 34h10L${x + 22} 33l-12 4c-3 8-17 8-20 0z" fill="${color}"/>` +
        `<path d="M${x - 19} 112h38" stroke="${shade}" stroke-width="6" stroke-dasharray="2 2"/>`
      );
    default: {
      // shirt
      return (
        `<path d="M${x - 21} 33 ${x - 30} 62l8 3 2-12v76h42V53l2 12 8-3L${x + 21} 33l-10 3-11 10-11-10z" fill="${color}"/>` +
        `<path d="M${x} 46v82" stroke="${shade}" stroke-width="1.5"/>`
      );
    }
  }
}

export function rackSVG(seed) {
  const rnd = seeded(seed);
  const count = 6 + Math.floor(rnd() * 3);
  const width = 70 + count * 48;
  const types = ['shirt', 'coat', 'dress', 'knit'];
  const kind = types[Math.floor(rnd() * types.length)];
  let clothes = '';
  for (let i = 0; i < count; i++) {
    const x = 50 + i * 48 + (rnd() - 0.5) * 8;
    const type = rnd() < 0.6 ? kind : types[Math.floor(rnd() * types.length)];
    clothes += hanger(x) + garment(x, type, CLOTH[Math.floor(rnd() * CLOTH.length)], rnd);
  }
  return `<svg viewBox="0 0 ${width} 260" xmlns="http://www.w3.org/2000/svg" focusable="false">
    <path d="M18 14h${width - 36}" stroke="#4d4033" stroke-width="5" stroke-linecap="round"/>
    <path d="M24 14v238M${width - 24} 14v238" stroke="#4d4033" stroke-width="5"/>
    <path d="M10 254h30M${width - 40} 254h30" stroke="#3a3027" stroke-width="6" stroke-linecap="round"/>
    ${clothes}
    <ellipse cx="${width / 2}" cy="256" rx="${width / 2.2}" ry="5" fill="rgba(40,20,5,.25)"/>
  </svg>`;
}

export function plantSVG(seed) {
  const rnd = seeded(seed);
  let leaves = '';
  const n = 9 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = 40 + t * 200;
    const side = i % 2 ? 1 : -1;
    const len = 46 + rnd() * 26;
    const x = 120 + side * (4 + rnd() * 6);
    const ex = x + side * len;
    const ey = y - 18 - rnd() * 20;
    const col = rnd() < 0.5 ? '#1f3d2d' : '#294d39';
    leaves += `<path d="M${x} ${y}C${x + side * len * 0.2} ${y - 34} ${ex - side * 6} ${ey - 16} ${ex} ${ey}C${ex - side * 10} ${ey + 22} ${x + side * 14} ${y + 10} ${x} ${y}z" fill="${col}"/>`;
  }
  return `<svg viewBox="0 0 240 400" xmlns="http://www.w3.org/2000/svg" focusable="false">
    <path d="M120 300V30" stroke="#3a2a1a" stroke-width="5"/>
    ${leaves}
    <path d="M70 300h100l-12 96H82z" fill="#7a4128"/>
    <path d="M64 296h112v14H64z" fill="#8d4c30"/>
  </svg>`;
}

export function mannequinSVG(seed) {
  const rnd = seeded(seed);
  const coat = CLOTH[Math.floor(rnd() * 5)];
  return `<svg viewBox="0 0 200 400" xmlns="http://www.w3.org/2000/svg" focusable="false">
    <path d="M100 368V398M70 398h60" stroke="#2c241c" stroke-width="6" stroke-linecap="round"/>
    <ellipse cx="100" cy="34" rx="16" ry="20" fill="#d9c6a6"/>
    <path d="M92 52h16v14H92z" fill="#cdb995"/>
    <path d="M62 74c10-10 66-10 76 0l8 112-14 176H68L54 186z" fill="${coat}"/>
    <path d="M100 70v290" stroke="rgba(0,0,0,.2)" stroke-width="2"/>
    <path d="M62 76 46 200h12l10-90M138 76l16 124h-12l-10-90" fill="${coat}" opacity=".9"/>
  </svg>`;
}
