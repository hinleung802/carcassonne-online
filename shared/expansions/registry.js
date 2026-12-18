import { BASE_EXPANSION } from './base.js';
import { RIVER_EXPANSION } from './river.js';
import { INNS_CATHEDRALS_EXPANSION } from './inns_cathedrals.js';
import { ABBOT_EXPANSION } from './abbot.js';

/**
 * Modular Expansion Registry.
 * Each expansion registers its metadata and tile definitions here.
 */
export const EXPANSIONS = {
  [BASE_EXPANSION.id]: BASE_EXPANSION,
  [RIVER_EXPANSION.id]: RIVER_EXPANSION,
  [INNS_CATHEDRALS_EXPANSION.id]: INNS_CATHEDRALS_EXPANSION,
  [ABBOT_EXPANSION.id]: ABBOT_EXPANSION,
};

export const EXPANSION_LIST = Object.values(EXPANSIONS);

/**
 * Lookup any tile definition by its unique code across all registered expansions.
 */
export const TILE_DEFS = {};
for (const exp of EXPANSION_LIST) {
  for (const tile of exp.tiles) {
    TILE_DEFS[tile.code] = { ...tile, expansion: exp.id };
  }
}

export function getTileDef(code) {
  const def = TILE_DEFS[code];
  if (!def) throw new Error(`Unknown tile code: ${code}`);
  return def;
}

/**
 * Fisher-Yates shuffle (accepts optional deterministic rng for testing).
 */
export function shuffle(arr, rng = Math.random) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Builds the starting tile and ordered draw deck for the chosen expansions.
 * Returns { startTileCode, deck } where deck[0] is the next tile to draw.
 */
export function buildDeck(enabledExpansionIds = ['base'], rng = Math.random) {
  const enabled = new Set(['base', ...enabledExpansionIds]);
  const useRiver = enabled.has('river');

  // Build main tile pool from Base + any non-river tile expansions (e.g., Inns & Cathedrals)
  const mainPool = [];
  let baseStartRemoved = false;

  for (const exp of EXPANSION_LIST) {
    if (!enabled.has(exp.id) || exp.id === 'river') continue;
    for (const tile of exp.tiles) {
      for (let i = 0; i < tile.count; i++) {
        if (!useRiver && exp.id === 'base' && tile.isStartTile && !baseStartRemoved) {
          baseStartRemoved = true;
          continue;
        }
        mainPool.push(tile.code);
      }
    }
  }

  const shuffledMain = shuffle(mainPool, rng);

  if (!useRiver) {
    return {
      startTileCode: 'D',
      deck: shuffledMain,
    };
  }

  // River expansion: start with R_SRC, then 10 shuffled middle river tiles, then R_LAKE, then main pool.
  const riverMiddle = [];
  for (const tile of RIVER_EXPANSION.tiles) {
    if (tile.riverRole === 'middle') {
      for (let i = 0; i < tile.count; i++) {
        riverMiddle.push(tile.code);
      }
    }
  }

  return {
    startTileCode: 'R_SRC',
    deck: [...shuffle(riverMiddle, rng), 'R_LAKE', ...shuffledMain],
  };
}
