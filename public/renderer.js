import { getTileDef } from '/shared/expansions/registry.js';
import { GARDEN_TILE_POSITIONS } from '/shared/expansions/abbot.js';
import { getRotatedFeatures } from '/shared/tiles.js';

const COLOR_MAP = {
  red: { fill: '#c0392b', stroke: '#6e1b13' },
  blue: { fill: '#2471a3', stroke: '#133e5c' },
  green: { fill: '#1e8449', stroke: '#0f4726' },
  yellow: { fill: '#d4ac0d', stroke: '#7d6306' },
  black: { fill: '#2c3e50', stroke: '#111921' },
  purple: { fill: '#7d3c98', stroke: '#4a235a' },
};

const SIDE_MID = {
  N: [50, 0],
  E: [100, 50],
  S: [50, 100],
  W: [0, 50],
  C: [50, 50],
  C_SOUTH: [50, 68],
};

function renderCathedral() {
  return `
    <g transform="translate(50, 50)">
      <polygon points="0,-28 18,-10 18,18 -18,18 -18,-10" fill="#e8dcc4" stroke="#4a2e16" stroke-width="2"/>
      <polygon points="0,-32 14,-14 -14,-14" fill="#3a6085" stroke="#1e354d" stroke-width="1.5"/>
      <rect x="-22" y="-6" width="8" height="24" fill="#dfd0b2" stroke="#4a2e16" stroke-width="1.4"/>
      <rect x="14" y="-6" width="8" height="24" fill="#dfd0b2" stroke="#4a2e16" stroke-width="1.4"/>
      <polygon points="-23,-6 -18,-18 -13,-6" fill="#2e5275" stroke="#1e354d" stroke-width="1.2"/>
      <polygon points="13,-6 18,-18 23,-6" fill="#2e5275" stroke="#1e354d" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="6" fill="#f5d57a" stroke="#5b381e" stroke-width="1.4"/>
      <circle cx="0" cy="0" r="3" fill="#b83b2c"/>
      <path d="M0,-36 L0,-28 M-3,-33 L3,-33" stroke="#f5d57a" stroke-width="1.6"/>
    </g>
  `;
}

function renderCityShape(city) {
  const s = new Set(city.sides);
  let path = '';
  let shieldPos = [50, 50];

  if (s.size === 4) {
    path = 'M0,0 L100,0 L100,100 L0,100 Z';
    shieldPos = [70, 32];
  } else if (s.size === 3) {
    path = 'M0,0 L100,0 L100,100 Q50,62 0,100 Z';
    shieldPos = [74, 28];
  } else if (s.size === 2) {
    if (s.has('E') && s.has('W')) {
      path = 'M0,0 Q50,24 100,0 L100,100 Q50,76 0,100 Z';
      shieldPos = [72, 34];
    } else if (s.has('N') && s.has('W')) {
      path = 'M0,0 L100,0 Q44,44 0,100 Z';
      shieldPos = [24, 24];
    }
  } else if (s.size === 1) {
    if (s.has('N')) {
      path = 'M0,0 L100,0 Q50,42 0,0 Z';
      shieldPos = [50, 14];
    } else if (s.has('E')) {
      path = 'M100,0 L100,100 Q58,50 100,0 Z';
      shieldPos = [86, 50];
    } else if (s.has('S')) {
      path = 'M0,100 L100,100 Q50,58 0,100 Z';
      shieldPos = [50, 86];
    } else if (s.has('W')) {
      path = 'M0,0 L0,100 Q42,50 0,0 Z';
      shieldPos = [14, 50];
    }
  }

  let rooftops = '';
  if (!city.cathedral) {
    if (s.size >= 3) {
      rooftops = `
        <rect x="26" y="18" width="14" height="10" rx="1" fill="#8e3b2e" stroke="#4a2315" stroke-width="1"/>
        <rect x="46" y="28" width="16" height="11" rx="1" fill="#a84938" stroke="#4a2315" stroke-width="1"/>
        <rect x="64" y="16" width="12" height="9" rx="1" fill="#7d3227" stroke="#4a2315" stroke-width="1"/>
      `;
    } else if (s.size === 2 && s.has('N') && s.has('W')) {
      rooftops = `
        <rect x="16" y="14" width="14" height="9" rx="1" fill="#8e3b2e" stroke="#4a2315" stroke-width="1"/>
        <rect x="34" y="8" width="12" height="8" rx="1" fill="#a84938" stroke="#4a2315" stroke-width="1"/>
      `;
    } else if (s.size === 2 && s.has('E') && s.has('W')) {
      rooftops = `
        <rect x="32" y="38" width="14" height="10" rx="1" fill="#8e3b2e" stroke="#4a2315" stroke-width="1"/>
        <rect x="54" y="48" width="15" height="10" rx="1" fill="#a84938" stroke="#4a2315" stroke-width="1"/>
      `;
    }
  }

  const pennantSvg = city.pennant
    ? `<g transform="translate(${shieldPos[0]}, ${shieldPos[1]})">
        <path d="M-7,-8 L7,-8 L7,1 Q7,8 0,11 Q-7,8 -7,1 Z" fill="#1f5c99" stroke="#f5d57a" stroke-width="1.8"/>
        <path d="M0,-6 L0,8 M-5,-1 L5,-1" stroke="#f5d57a" stroke-width="1.5"/>
       </g>`
    : '';

  const cathedralSvg = city.cathedral ? renderCathedral() : '';

  return `
    <g>
      <path d="${path}" fill="#c18952" stroke="#5b381e" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="${path}" fill="url(#cityStone)" opacity="0.32"/>
      ${rooftops}
      ${cathedralSvg}
      ${pennantSvg}
    </g>
  `;
}

function renderInn([ix, iy]) {
  return `
    <g transform="translate(${ix}, ${iy})">
      <ellipse cx="6" cy="5" rx="11" ry="7" fill="#3f85ad" stroke="#22516e" stroke-width="1.3"/>
      <rect x="-11" y="-7" width="14" height="10" rx="1" fill="#f0dfb8" stroke="#563518" stroke-width="1.2"/>
      <polygon points="-13,-7 -4,-14 5,-7" fill="#a83b2d" stroke="#561b13" stroke-width="1.2"/>
      <rect x="-6" y="-2" width="4" height="5" fill="#633c1b"/>
    </g>
  `;
}

function renderGarden([gx, gy]) {
  return `
    <g transform="translate(${gx}, ${gy})">
      <rect x="-11" y="-11" width="22" height="22" rx="4" fill="#4f7c33" stroke="#2d4c1c" stroke-width="1.4"/>
      <rect x="-7" y="-7" width="14" height="14" rx="2" fill="#9fc268"/>
      <circle cx="-3" cy="-3" r="2.2" fill="#e74c3c"/>
      <circle cx="3" cy="-3" r="2.2" fill="#f4d03f"/>
      <circle cx="-3" cy="3" r="2.2" fill="#9b59b6"/>
      <circle cx="3" cy="3" r="2.2" fill="#f39c12"/>
      <circle cx="0" cy="0" r="1.8" fill="#ffffff"/>
    </g>
  `;
}

function renderRiver(river) {
  if (!river) return '';
  let d = '';
  let extra = '';

  if (river.type === 'source') {
    d = 'M50,48 Q54,75 50,100';
    extra = `
      <ellipse cx="50" cy="44" rx="14" ry="11" fill="#3a7ca5" stroke="#22516e" stroke-width="2"/>
      <ellipse cx="48" cy="42" rx="7" ry="4.5" fill="#70b5dc" opacity="0.7"/>
    `;
  } else if (river.type === 'lake') {
    d = 'M50,0 Q46,24 50,48';
    extra = `
      <ellipse cx="50" cy="58" rx="22" ry="16" fill="#3a7ca5" stroke="#22516e" stroke-width="2.2"/>
      <ellipse cx="47" cy="55" rx="12" ry="7" fill="#6eb4dc" opacity="0.65"/>
    `;
  } else if (river.type === 'straight') {
    const [a, b] = river.sides;
    const p1 = SIDE_MID[a];
    const p2 = SIDE_MID[b];
    d =
      a === 'N' && b === 'S'
        ? `M${p1[0]},${p1[1]} C58,34 42,66 ${p2[0]},${p2[1]}`
        : `M${p1[0]},${p1[1]} C34,58 66,42 ${p2[0]},${p2[1]}`;
  } else if (river.type === 'curve') {
    const [a, b] = river.sides;
    const p1 = SIDE_MID[a];
    const p2 = SIDE_MID[b];
    d = `M${p1[0]},${p1[1]} Q50,50 ${p2[0]},${p2[1]}`;
  }

  return `
    <g>
      <path d="${d}" fill="none" stroke="#245370" stroke-width="19" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="#3f85ad" stroke-width="14.5" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="#7bc1e4" stroke-width="3.2" stroke-dasharray="7 7" stroke-linecap="round" opacity="0.75"/>
      ${extra}
    </g>
  `;
}

function renderRoads(roads, junction, bridge) {
  if (!roads || roads.length === 0) return '';
  let out = '';

  for (const [a, b] of roads) {
    const p1 = SIDE_MID[a];
    const p2 = SIDE_MID[b];
    const isStraight = (a === 'N' && b === 'S') || (a === 'E' && b === 'W');
    const isEnd = b === 'C' || b === 'C_SOUTH';
    const d =
      isStraight || isEnd
        ? `M${p1[0]},${p1[1]} L${p2[0]},${p2[1]}`
        : `M${p1[0]},${p1[1]} Q50,50 ${p2[0]},${p2[1]}`;

    out += `
      <path d="${d}" fill="none" stroke="#664f33" stroke-width="11" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="#e9d8b4" stroke-width="7.4" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="#cbb282" stroke-width="1.4" stroke-dasharray="4 4"/>
    `;
  }

  if (bridge) {
    out += `
      <rect x="34" y="42" width="32" height="16" rx="2" fill="#8b5a2b" stroke="#452b12" stroke-width="1.8"/>
      <line x1="40" y1="42" x2="40" y2="58" stroke="#452b12" stroke-width="1.2"/>
      <line x1="50" y1="42" x2="50" y2="58" stroke="#452b12" stroke-width="1.2"/>
      <line x1="60" y1="42" x2="60" y2="58" stroke="#452b12" stroke-width="1.2"/>
    `;
  }

  if (junction) {
    out += `
      <circle cx="50" cy="50" r="9.5" fill="#d9c39a" stroke="#664f33" stroke-width="2"/>
      <circle cx="50" cy="50" r="3.5" fill="#8e3b2e"/>
    `;
  }

  return `<g>${out}</g>`;
}

function renderMonastery(code) {
  const cy = code === 'R_MON' ? 24 : 46;
  return `
    <g transform="translate(50, ${cy})">
      <rect x="-15" y="-12" width="30" height="24" rx="3" fill="#d9cbb1" stroke="#5e462d" stroke-width="1.6"/>
      <polygon points="-13,-4 0,-15 13,-4" fill="#a83b2d" stroke="#561b13" stroke-width="1.4"/>
      <rect x="-10" y="-4" width="20" height="13" fill="#efe3ca" stroke="#5e462d" stroke-width="1.2"/>
      <rect x="4" y="-16" width="7" height="14" fill="#d9cbb1" stroke="#5e462d" stroke-width="1.2"/>
      <polygon points="3,-16 7.5,-22 12,-16" fill="#8c2e22" stroke="#561b13" stroke-width="1.1"/>
      <path d="M-2,2 L2,2 M0,0 L0,6" stroke="#561b13" stroke-width="1.4"/>
    </g>
  `;
}

export function renderMeepleSVG(colorId, type, x, y, kind = 'normal') {
  const c = COLOR_MAP[colorId] || COLOR_MAP.red;
  const rot = type === 'farm' ? 'rotate(90)' : '';

  if (kind === 'abbot') {
    return `
      <g transform="translate(${x}, ${y})" filter="drop-shadow(0px 2px 2px rgba(0,0,0,0.6))">
        <path
          d="M0,-13 L5,-7 L3.2,-2 L8,2 L4,4 L6,11 L-6,11 L-4,4 L-8,2 L-3.2,-2 L-5,-7 Z"
          fill="${c.fill}"
          stroke="#f7dc6f"
          stroke-width="1.5"
        />
        <path d="M0,-8 L0,-3 M-2.2,-5.5 L2.2,-5.5" stroke="#fff9e6" stroke-width="1.3"/>
      </g>
    `;
  }

  const scale = kind === 'big' ? 'scale(1.38)' : 'scale(1)';
  const strokeCol = kind === 'big' ? '#f7dc6f' : '#fff6e0';
  const crown =
    kind === 'big'
      ? `<text x="0" y="3.5" text-anchor="middle" font-size="7" font-weight="900" fill="#fff8dc">2</text>`
      : '';

  return `
    <g transform="translate(${x}, ${y}) ${rot} ${scale}" filter="drop-shadow(0px 2px 2px rgba(0,0,0,0.55))">
      <path
        d="M0,-10 C3,-10 4.8,-8 4.8,-5.5 C4.8,-3.7 3.8,-2.4 2.5,-1.8 L8.5,1.2 C9.5,1.7 9.5,3.2 8.2,3.6 L4.2,4.4 L6.5,10.5 L1.5,10.5 L0,6.5 L-1.5,10.5 L-6.5,10.5 L-4.2,4.4 L-8.2,3.6 C-9.5,3.2 -9.5,1.7 -8.5,1.2 L-2.5,-1.8 C-3.8,-2.4 -4.8,-3.7 -4.8,-5.5 C-4.8,-8 -3,-10 0,-10 Z"
        fill="${c.fill}"
        stroke="${strokeCol}"
        stroke-width="1.4"
      />
      ${crown}
    </g>
  `;
}

/**
 * Generate a complete 100x100 SVG string for a tile with its rotation, active expansions, and placed meeples.
 */
export function renderTileSVG(
  code,
  rotation = 0,
  meeples = [],
  playersById = {},
  expansions = ['base']
) {
  const def = getTileDef(code);
  const v = def.visual || {};
  const deg = (((rotation % 4) + 4) % 4) * 90;

  let layers = '';
  layers += `
    <rect x="0" y="0" width="100" height="100" fill="#82a552"/>
    <circle cx="24" cy="24" r="18" fill="#8eb15c" opacity="0.45"/>
    <circle cx="76" cy="74" r="22" fill="#739445" opacity="0.4"/>
    <circle cx="78" cy="24" r="12" fill="#90b35e" opacity="0.3"/>
  `;

  if (v.river) layers += renderRiver(v.river);
  if (v.roads) layers += renderRoads(v.roads, v.junction, v.bridge);
  if (v.cities) {
    for (const c of v.cities) {
      layers += renderCityShape(c);
    }
  }
  if (v.monastery) layers += renderMonastery(code);
  if (v.innPos) layers += renderInn(v.innPos);
  if (expansions && expansions.includes('abbot') && GARDEN_TILE_POSITIONS[code]) {
    layers += renderGarden(GARDEN_TILE_POSITIONS[code]);
  }

  let meeplesSvg = '';
  if (meeples && meeples.length > 0) {
    const feats = getRotatedFeatures(code, rotation, expansions);
    for (const m of meeples) {
      const f = feats.find((ft) => ft.id === m.featureId);
      if (!f) continue;
      const player = playersById[m.playerId];
      meeplesSvg += renderMeepleSVG(
        player?.color || 'red',
        m.type,
        f.pos[0],
        f.pos[1],
        m.kind || 'normal'
      );
    }
  }

  return `
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="cityStone" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="none" stroke="#5b381e" stroke-width="0.6"/>
          <line x1="6" y1="0" x2="6" y2="6" stroke="#5b381e" stroke-width="0.6"/>
          <line x1="0" y1="6" x2="12" y2="6" stroke="#5b381e" stroke-width="0.6"/>
        </pattern>
      </defs>
      <g transform="rotate(${deg} 50 50)">
        ${layers}
      </g>
      <rect x="0.5" y="0.5" width="99" height="99" fill="none" stroke="rgba(43,29,18,0.35)" stroke-width="1"/>
      ${meeplesSvg}
    </svg>
  `;
}
