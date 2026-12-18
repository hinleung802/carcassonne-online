import { getTileDef } from './expansions/registry.js';
import { ABBOT_FEATURE_ID, GARDEN_TILE_POSITIONS } from './expansions/abbot.js';

// Directions: 0 = N, 1 = E, 2 = S, 3 = W
export const DIRS = [
  { name: 'N', dx: 0, dy: -1, opp: 2 },
  { name: 'E', dx: 1, dy: 0, opp: 3 },
  { name: 'S', dx: 0, dy: 1, opp: 0 },
  { name: 'W', dx: -1, dy: 0, opp: 1 },
];

export const DIR_INDEX = { N: 0, E: 1, S: 2, W: 3 };

/**
 * Opposite port across the shared border of two adjacent tiles.
 * N (0,1,2) <-> S (8,7,6)
 * E (3,4,5) <-> W (11,10,9)
 */
export const OPPOSITE_PORT = [8, 7, 6, 11, 10, 9, 2, 1, 0, 5, 4, 3];

export function portToDir(port) {
  return Math.floor(port / 3);
}

export function rotatePort(port, rotation) {
  return (port + ((rotation % 4) + 4) % 4 * 3) % 12;
}

export function getRotatedEdges(code, rotation) {
  const def = getTileDef(code);
  const r = ((rotation % 4) + 4) % 4;
  return [0, 1, 2, 3].map((side) => def.edges[(side - r + 4) % 4]);
}

export function rotatePos([x, y], rotation) {
  const r = ((rotation % 4) + 4) % 4;
  if (r === 0) return [x, y];
  if (r === 1) return [100 - y, x];
  if (r === 2) return [100 - x, 100 - y];
  return [y, 100 - x];
}

export function getRotatedFeatures(code, rotation, expansions = ['base']) {
  const def = getTileDef(code);
  const r = ((rotation % 4) + 4) % 4;
  const list = def.features.map((f) => ({
    ...f,
    ports: f.ports.map((p) => rotatePort(p, r)),
    pos: rotatePos(f.pos, r),
  }));

  if (expansions && expansions.includes('abbot') && GARDEN_TILE_POSITIONS[code]) {
    list.push({
      id: ABBOT_FEATURE_ID,
      type: 'garden',
      ports: [],
      pos: rotatePos(GARDEN_TILE_POSITIONS[code], r),
    });
  }

  return list;
}

export function coordKey(x, y) {
  return `${x},${y}`;
}

export function parseKey(key) {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}
