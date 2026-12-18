/**
 * Carcassonne Expansion: The River (12 tiles).
 *
 * Placement Rules:
 * - Game begins with R_SRC (Spring) at (0, 0).
 * - The 10 middle river tiles are shuffled and played first, followed by R_LAKE (Lake).
 * - Every river tile must connect its river edge to the open river end.
 * - No immediate U-turn: a curved river tile cannot turn in the same direction as the previous curved river tile.
 * - After the Lake is placed, the base deck (all 72 tiles) is played normally.
 */

export const RIVER_TILES = [
  {
    code: 'R_SRC',
    count: 1,
    riverRole: 'source',
    edges: ['field', 'field', 'river', 'field'],
    visual: { river: { type: 'source', sides: ['S'] } },
    features: [
      { id: 0, type: 'farm', ports: [0, 2, 3, 5, 6, 8, 9, 11], adjacentCities: [], pos: [50, 26] },
    ],
  },
  {
    code: 'R_LAKE',
    count: 1,
    riverRole: 'lake',
    edges: ['river', 'field', 'field', 'field'],
    visual: { river: { type: 'lake', sides: ['N'] } },
    features: [
      { id: 0, type: 'farm', ports: [0, 2, 3, 5, 6, 8, 9, 11], adjacentCities: [], pos: [50, 78] },
    ],
  },
  {
    code: 'R_STR',
    count: 2,
    riverRole: 'middle',
    edges: ['river', 'field', 'river', 'field'],
    visual: { river: { type: 'straight', sides: ['N', 'S'] } },
    features: [
      { id: 0, type: 'farm', ports: [2, 3, 5, 6], adjacentCities: [], pos: [80, 50] },
      { id: 1, type: 'farm', ports: [0, 8, 9, 11], adjacentCities: [], pos: [20, 50] },
    ],
  },
  {
    code: 'R_CRV',
    count: 2,
    riverRole: 'middle',
    isRiverCurve: true,
    edges: ['field', 'field', 'river', 'river'],
    visual: { river: { type: 'curve', sides: ['S', 'W'] } },
    features: [
      { id: 0, type: 'farm', ports: [0, 2, 3, 5, 6, 11], adjacentCities: [], pos: [66, 34] },
      { id: 1, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [16, 84] },
    ],
  },
  {
    code: 'R_BRIDGE',
    count: 1,
    riverRole: 'middle',
    edges: ['river', 'road', 'river', 'road'],
    visual: { river: { type: 'straight', sides: ['N', 'S'] }, roads: [['E', 'W']], bridge: true },
    features: [
      { id: 0, type: 'road', ports: [4, 10], pos: [24, 50] },
      { id: 1, type: 'farm', ports: [2, 3], adjacentCities: [], pos: [80, 22] },
      { id: 2, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [80, 78] },
      { id: 3, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [20, 78] },
      { id: 4, type: 'farm', ports: [0, 11], adjacentCities: [], pos: [20, 22] },
    ],
  },
  {
    code: 'R_MON',
    count: 1,
    riverRole: 'middle',
    edges: ['field', 'river', 'road', 'river'],
    visual: { river: { type: 'straight', sides: ['E', 'W'] }, monastery: true, roads: [['S', 'C_SOUTH']] },
    features: [
      { id: 0, type: 'monastery', ports: [], pos: [50, 24] },
      { id: 1, type: 'road', ports: [7], pos: [50, 84] },
      { id: 2, type: 'farm', ports: [0, 2, 3, 11], adjacentCities: [], pos: [20, 20] },
      { id: 3, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [80, 82] },
      { id: 4, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [20, 82] },
    ],
  },
  {
    code: 'R_CITIES',
    count: 1,
    riverRole: 'middle',
    edges: ['river', 'city', 'river', 'city'],
    visual: { river: { type: 'straight', sides: ['N', 'S'] }, cities: [{ sides: ['E'] }, { sides: ['W'] }] },
    features: [
      { id: 0, type: 'city', ports: [4], pennant: false, pos: [84, 50] },
      { id: 1, type: 'city', ports: [10], pennant: false, pos: [16, 50] },
      { id: 2, type: 'farm', ports: [2, 6], adjacentCities: [0], pos: [66, 22] },
      { id: 3, type: 'farm', ports: [0, 8], adjacentCities: [1], pos: [34, 22] },
    ],
  },
  {
    code: 'R_CTY_CRV',
    count: 1,
    riverRole: 'middle',
    isRiverCurve: true,
    edges: ['city', 'river', 'river', 'city'],
    visual: { river: { type: 'curve', sides: ['E', 'S'] }, cities: [{ sides: ['N', 'W'] }] },
    features: [
      { id: 0, type: 'city', ports: [1, 10], pennant: false, pos: [28, 28] },
      { id: 1, type: 'farm', ports: [3, 8], adjacentCities: [0], pos: [52, 52] },
      { id: 2, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [84, 84] },
    ],
  },
  {
    code: 'R_RD_CRV',
    count: 1,
    riverRole: 'middle',
    isRiverCurve: true,
    edges: ['road', 'road', 'river', 'river'],
    visual: { river: { type: 'curve', sides: ['S', 'W'] }, roads: [['N', 'E']] },
    features: [
      { id: 0, type: 'road', ports: [1, 4], pos: [68, 32] },
      { id: 1, type: 'farm', ports: [2, 3], adjacentCities: [], pos: [84, 16] },
      { id: 2, type: 'farm', ports: [0, 5, 6, 11], adjacentCities: [], pos: [52, 52] },
      { id: 3, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [16, 84] },
    ],
  },
  {
    code: 'R_CTY_RD',
    count: 1,
    riverRole: 'middle',
    edges: ['city', 'river', 'road', 'river'],
    visual: { river: { type: 'straight', sides: ['E', 'W'] }, cities: [{ sides: ['N'] }], roads: [['S', 'C_SOUTH']] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 18] },
      { id: 1, type: 'road', ports: [7], pos: [50, 84] },
      { id: 2, type: 'farm', ports: [3, 11], adjacentCities: [0], pos: [24, 34] },
      { id: 3, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [80, 82] },
      { id: 4, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [20, 82] },
    ],
  },
];

export const RIVER_EXPANSION = {
  id: 'river',
  name: '河流擴充 (The River)',
  nameEn: 'The River',
  description: '12 塊河流板塊，開局由源頭起先拼出一條河流，再接續基礎版（含防 U-turn 規則）。',
  required: false,
  tileCount: 12,
  tiles: RIVER_TILES,
};
