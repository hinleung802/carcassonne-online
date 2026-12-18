/**
 * Carcassonne Expansion 1: Inns & Cathedrals (18 tiles).
 *
 * Rules:
 * - Each player receives 1 Big Meeple (weight = 2 for majority control).
 * - Roads containing at least one Inn (`hasInn: true`) score 2 pts/tile when completed,
 *   but 0 pts if incomplete at end game.
 * - Cities containing at least one Cathedral (`hasCathedral: true`) score 3 pts/tile + 3 pts/pennant
 *   when completed, but 0 pts if incomplete at end game.
 * - Expands maximum player count up to 6.
 */

export const INNS_CATHEDRALS_TILES = [
  {
    code: 'IC_CATH',
    count: 2,
    edges: ['city', 'city', 'city', 'city'],
    visual: { cities: [{ sides: ['N', 'E', 'S', 'W'], cathedral: true }] },
    features: [
      { id: 0, type: 'city', ports: [1, 4, 7, 10], pennant: false, hasCathedral: true, pos: [50, 50] },
    ],
  },
  {
    code: 'IC_INN_STR',
    count: 2,
    edges: ['road', 'field', 'road', 'field'],
    visual: { roads: [['N', 'S']], innPos: [72, 42] },
    features: [
      { id: 0, type: 'road', ports: [1, 7], hasInn: true, pos: [50, 50] },
      { id: 1, type: 'farm', ports: [2, 3, 5, 6], adjacentCities: [], pos: [82, 74] },
      { id: 2, type: 'farm', ports: [0, 8, 9, 11], adjacentCities: [], pos: [20, 50] },
    ],
  },
  {
    code: 'IC_INN_CRV',
    count: 2,
    edges: ['field', 'field', 'road', 'road'],
    visual: { roads: [['S', 'W']], innPos: [64, 34] },
    features: [
      { id: 0, type: 'road', ports: [7, 10], hasInn: true, pos: [36, 64] },
      { id: 1, type: 'farm', ports: [0, 2, 3, 5, 6, 11], adjacentCities: [], pos: [78, 66] },
      { id: 2, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [16, 84] },
    ],
  },
  {
    code: 'IC_INN_CTY_RD',
    count: 2,
    edges: ['city', 'road', 'field', 'road'],
    visual: { cities: [{ sides: ['N'] }], roads: [['E', 'W']], innPos: [28, 72] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 18] },
      { id: 1, type: 'road', ports: [4, 10], hasInn: true, pos: [50, 50] },
      { id: 2, type: 'farm', ports: [3, 11], adjacentCities: [0], pos: [78, 36] },
      { id: 3, type: 'farm', ports: [5, 6, 8, 9], adjacentCities: [], pos: [64, 80] },
    ],
  },
  {
    code: 'IC_INN_CTY_CRV',
    count: 2,
    edges: ['city', 'road', 'road', 'city'],
    visual: { cities: [{ sides: ['N', 'W'], pennant: true }], roads: [['E', 'S']], innPos: [76, 36] },
    features: [
      { id: 0, type: 'city', ports: [1, 10], pennant: true, pos: [28, 28] },
      { id: 1, type: 'road', ports: [4, 7], hasInn: true, pos: [66, 66] },
      { id: 2, type: 'farm', ports: [3, 8], adjacentCities: [0], pos: [50, 54] },
      { id: 3, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [84, 84] },
    ],
  },
  {
    code: 'IC_INN_3WAY',
    count: 1,
    edges: ['field', 'road', 'road', 'road'],
    visual: { roads: [['E', 'C'], ['S', 'C'], ['W', 'C']], junction: true, innPos: [72, 74] },
    features: [
      { id: 0, type: 'road', ports: [4], pos: [78, 50] },
      { id: 1, type: 'road', ports: [7], hasInn: true, pos: [50, 80] },
      { id: 2, type: 'road', ports: [10], pos: [22, 50] },
      { id: 3, type: 'farm', ports: [0, 2, 3, 11], adjacentCities: [], pos: [50, 22] },
      { id: 4, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [84, 84] },
      { id: 5, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [20, 80] },
    ],
  },
  {
    code: 'IC_CTY_3_INN',
    count: 1,
    edges: ['city', 'city', 'road', 'city'],
    visual: { cities: [{ sides: ['N', 'E', 'W'], pennant: false }], roads: [['S', 'C_SOUTH']], innPos: [74, 82] },
    features: [
      { id: 0, type: 'city', ports: [1, 4, 10], pennant: false, pos: [50, 34] },
      { id: 1, type: 'road', ports: [7], hasInn: true, pos: [50, 84] },
      { id: 2, type: 'farm', ports: [6], adjacentCities: [0], pos: [84, 88] },
      { id: 3, type: 'farm', ports: [8], adjacentCities: [0], pos: [22, 86] },
    ],
  },
  {
    code: 'IC_MON_RD2',
    count: 1,
    edges: ['field', 'road', 'road', 'field'],
    visual: { monastery: true, roads: [['E', 'C'], ['S', 'C']] },
    features: [
      { id: 0, type: 'monastery', ports: [], pos: [44, 44] },
      { id: 1, type: 'road', ports: [4], pos: [80, 50] },
      { id: 2, type: 'road', ports: [7], pos: [50, 82] },
      { id: 3, type: 'farm', ports: [0, 2, 3, 8, 9, 11], adjacentCities: [], pos: [20, 24] },
      { id: 4, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [82, 82] },
    ],
  },
  {
    code: 'IC_CTY_SEP_RD',
    count: 1,
    edges: ['road', 'city', 'road', 'city'],
    visual: { cities: [{ sides: ['E'] }, { sides: ['W'] }], roads: [['N', 'S']] },
    features: [
      { id: 0, type: 'city', ports: [4], pennant: false, pos: [84, 50] },
      { id: 1, type: 'city', ports: [10], pennant: false, pos: [16, 50] },
      { id: 2, type: 'road', ports: [1, 7], pos: [50, 50] },
      { id: 3, type: 'farm', ports: [2, 6], adjacentCities: [0], pos: [66, 22] },
      { id: 4, type: 'farm', ports: [0, 8], adjacentCities: [1], pos: [34, 22] },
    ],
  },
  {
    code: 'IC_CTY_2_CRV',
    count: 2,
    edges: ['city', 'road', 'road', 'city'],
    visual: { cities: [{ sides: ['N'] }, { sides: ['W'] }], roads: [['E', 'S']] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 16] },
      { id: 1, type: 'city', ports: [10], pennant: false, pos: [16, 50] },
      { id: 2, type: 'road', ports: [4, 7], pos: [66, 66] },
      { id: 3, type: 'farm', ports: [3, 8], adjacentCities: [0, 1], pos: [44, 46] },
      { id: 4, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [84, 84] },
    ],
  },
  {
    code: 'IC_CTY_3_SEP',
    count: 1,
    edges: ['city', 'city', 'field', 'city'],
    visual: { cities: [{ sides: ['N'] }, { sides: ['E'] }, { sides: ['W'] }] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 16] },
      { id: 1, type: 'city', ports: [4], pennant: false, pos: [84, 50] },
      { id: 2, type: 'city', ports: [10], pennant: false, pos: [16, 50] },
      { id: 3, type: 'farm', ports: [6, 8], adjacentCities: [0, 1, 2], pos: [50, 74] },
    ],
  },
  {
    code: 'IC_CTY_2_INN',
    count: 1,
    edges: ['city', 'city', 'road', 'road'],
    visual: { cities: [{ sides: ['N'] }, { sides: ['E'] }], roads: [['S', 'W']], innPos: [44, 48] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 16] },
      { id: 1, type: 'city', ports: [4], pennant: false, pos: [84, 50] },
      { id: 2, type: 'road', ports: [7, 10], hasInn: true, pos: [36, 66] },
      { id: 3, type: 'farm', ports: [6, 11], adjacentCities: [0, 1], pos: [58, 56] },
      { id: 4, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [16, 84] },
    ],
  },
];

export const INNS_CATHEDRALS_EXPANSION = {
  id: 'inns_cathedrals',
  name: '旅館與大教堂 (Inns & Cathedrals)',
  nameEn: 'Inns & Cathedrals',
  description: '18 塊新板塊＋每人 1 隻大米寶（1 隻當 2 隻計）！旅館道路完成每格 2 分、大教堂城堡每格 3 分，但未完成變 0 分。',
  required: false,
  tileCount: 18,
  tiles: INNS_CATHEDRALS_TILES,
};
