/**
 * Standard Carcassonne Base Game (72 tiles, 24 unique tile types).
 *
 * Edge order: [N, E, S, W]
 * Perimeter ports (0..11 clockwise):
 *   N: 0 (NW), 1 (N), 2 (NE)
 *   E: 3 (NE), 4 (E), 5 (SE)
 *   S: 6 (SE), 7 (S), 8 (SW)
 *   W: 9 (SW), 10 (W), 11 (NW)
 *
 * Cities & Roads use center ports (1, 4, 7, 10).
 * Farms use corner ports (0, 2, 3, 5, 6, 8, 9, 11).
 */

export const BASE_TILES = [
  {
    code: 'A',
    count: 2,
    edges: ['field', 'field', 'road', 'field'],
    visual: { monastery: true, roads: [['S', 'C']] },
    features: [
      { id: 0, type: 'monastery', ports: [], pos: [50, 48] },
      { id: 1, type: 'road', ports: [7], pos: [50, 82] },
      { id: 2, type: 'farm', ports: [0, 2, 3, 5, 6, 8, 9, 11], adjacentCities: [], pos: [22, 26] },
    ],
  },
  {
    code: 'B',
    count: 4,
    edges: ['field', 'field', 'field', 'field'],
    visual: { monastery: true },
    features: [
      { id: 0, type: 'monastery', ports: [], pos: [50, 50] },
      { id: 1, type: 'farm', ports: [0, 2, 3, 5, 6, 8, 9, 11], adjacentCities: [], pos: [20, 22] },
    ],
  },
  {
    code: 'C',
    count: 1,
    edges: ['city', 'city', 'city', 'city'],
    visual: { cities: [{ sides: ['N', 'E', 'S', 'W'], pennant: true }] },
    features: [
      { id: 0, type: 'city', ports: [1, 4, 7, 10], pennant: true, pos: [50, 50] },
    ],
  },
  {
    code: 'D',
    count: 4,
    isStartTile: true,
    edges: ['city', 'road', 'field', 'road'],
    visual: { cities: [{ sides: ['N'] }], roads: [['E', 'W']] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 18] },
      { id: 1, type: 'road', ports: [4, 10], pos: [50, 52] },
      { id: 2, type: 'farm', ports: [3, 11], adjacentCities: [0], pos: [22, 38] },
      { id: 3, type: 'farm', ports: [5, 6, 8, 9], adjacentCities: [], pos: [50, 80] },
    ],
  },
  {
    code: 'E',
    count: 5,
    edges: ['city', 'field', 'field', 'field'],
    visual: { cities: [{ sides: ['N'] }] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 18] },
      { id: 1, type: 'farm', ports: [3, 5, 6, 8, 9, 11], adjacentCities: [0], pos: [50, 68] },
    ],
  },
  {
    code: 'F',
    count: 2,
    edges: ['field', 'city', 'field', 'city'],
    visual: { cities: [{ sides: ['E', 'W'], pennant: true }] },
    features: [
      { id: 0, type: 'city', ports: [4, 10], pennant: true, pos: [50, 50] },
      { id: 1, type: 'farm', ports: [0, 2], adjacentCities: [0], pos: [50, 14] },
      { id: 2, type: 'farm', ports: [6, 8], adjacentCities: [0], pos: [50, 86] },
    ],
  },
  {
    code: 'G',
    count: 1,
    edges: ['field', 'city', 'field', 'city'],
    visual: { cities: [{ sides: ['E', 'W'], pennant: false }] },
    features: [
      { id: 0, type: 'city', ports: [4, 10], pennant: false, pos: [50, 50] },
      { id: 1, type: 'farm', ports: [0, 2], adjacentCities: [0], pos: [50, 14] },
      { id: 2, type: 'farm', ports: [6, 8], adjacentCities: [0], pos: [50, 86] },
    ],
  },
  {
    code: 'H',
    count: 3,
    edges: ['field', 'city', 'field', 'city'],
    visual: { cities: [{ sides: ['E'] }, { sides: ['W'] }] },
    features: [
      { id: 0, type: 'city', ports: [4], pennant: false, pos: [82, 50] },
      { id: 1, type: 'city', ports: [10], pennant: false, pos: [18, 50] },
      { id: 2, type: 'farm', ports: [0, 2, 6, 8], adjacentCities: [0, 1], pos: [50, 50] },
    ],
  },
  {
    code: 'I',
    count: 2,
    edges: ['city', 'city', 'field', 'field'],
    visual: { cities: [{ sides: ['N'] }, { sides: ['E'] }] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 18] },
      { id: 1, type: 'city', ports: [4], pennant: false, pos: [82, 50] },
      { id: 2, type: 'farm', ports: [6, 8, 9, 11], adjacentCities: [0, 1], pos: [35, 68] },
    ],
  },
  {
    code: 'J',
    count: 3,
    edges: ['city', 'road', 'road', 'field'],
    visual: { cities: [{ sides: ['N'] }], roads: [['E', 'S']] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 18] },
      { id: 1, type: 'road', ports: [4, 7], pos: [64, 64] },
      { id: 2, type: 'farm', ports: [3, 8, 9, 11], adjacentCities: [0], pos: [28, 60] },
      { id: 3, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [84, 84] },
    ],
  },
  {
    code: 'K',
    count: 3,
    edges: ['city', 'field', 'road', 'road'],
    visual: { cities: [{ sides: ['N'] }], roads: [['S', 'W']] },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 18] },
      { id: 1, type: 'road', ports: [7, 10], pos: [36, 64] },
      { id: 2, type: 'farm', ports: [3, 5, 6, 11], adjacentCities: [0], pos: [72, 60] },
      { id: 3, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [16, 84] },
    ],
  },
  {
    code: 'L',
    count: 3,
    edges: ['city', 'road', 'road', 'road'],
    visual: { cities: [{ sides: ['N'] }], roads: [['E', 'C'], ['S', 'C'], ['W', 'C']], junction: true },
    features: [
      { id: 0, type: 'city', ports: [1], pennant: false, pos: [50, 18] },
      { id: 1, type: 'road', ports: [4], pos: [78, 52] },
      { id: 2, type: 'road', ports: [7], pos: [50, 80] },
      { id: 3, type: 'road', ports: [10], pos: [22, 52] },
      { id: 4, type: 'farm', ports: [3, 11], adjacentCities: [0], pos: [24, 36] },
      { id: 5, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [80, 80] },
      { id: 6, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [20, 80] },
    ],
  },
  {
    code: 'M',
    count: 2,
    edges: ['city', 'field', 'field', 'city'],
    visual: { cities: [{ sides: ['N', 'W'], pennant: true }] },
    features: [
      { id: 0, type: 'city', ports: [1, 10], pennant: true, pos: [30, 30] },
      { id: 1, type: 'farm', ports: [3, 5, 6, 8], adjacentCities: [0], pos: [70, 70] },
    ],
  },
  {
    code: 'N',
    count: 3,
    edges: ['city', 'field', 'field', 'city'],
    visual: { cities: [{ sides: ['N', 'W'], pennant: false }] },
    features: [
      { id: 0, type: 'city', ports: [1, 10], pennant: false, pos: [30, 30] },
      { id: 1, type: 'farm', ports: [3, 5, 6, 8], adjacentCities: [0], pos: [70, 70] },
    ],
  },
  {
    code: 'O',
    count: 2,
    edges: ['city', 'road', 'road', 'city'],
    visual: { cities: [{ sides: ['N', 'W'], pennant: true }], roads: [['E', 'S']] },
    features: [
      { id: 0, type: 'city', ports: [1, 10], pennant: true, pos: [28, 28] },
      { id: 1, type: 'road', ports: [4, 7], pos: [66, 66] },
      { id: 2, type: 'farm', ports: [3, 8], adjacentCities: [0], pos: [52, 52] },
      { id: 3, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [84, 84] },
    ],
  },
  {
    code: 'P',
    count: 3,
    edges: ['city', 'road', 'road', 'city'],
    visual: { cities: [{ sides: ['N', 'W'], pennant: false }], roads: [['E', 'S']] },
    features: [
      { id: 0, type: 'city', ports: [1, 10], pennant: false, pos: [28, 28] },
      { id: 1, type: 'road', ports: [4, 7], pos: [66, 66] },
      { id: 2, type: 'farm', ports: [3, 8], adjacentCities: [0], pos: [52, 52] },
      { id: 3, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [84, 84] },
    ],
  },
  {
    code: 'Q',
    count: 1,
    edges: ['city', 'city', 'field', 'city'],
    visual: { cities: [{ sides: ['N', 'E', 'W'], pennant: true }] },
    features: [
      { id: 0, type: 'city', ports: [1, 4, 10], pennant: true, pos: [50, 34] },
      { id: 1, type: 'farm', ports: [6, 8], adjacentCities: [0], pos: [50, 86] },
    ],
  },
  {
    code: 'R',
    count: 3,
    edges: ['city', 'city', 'field', 'city'],
    visual: { cities: [{ sides: ['N', 'E', 'W'], pennant: false }] },
    features: [
      { id: 0, type: 'city', ports: [1, 4, 10], pennant: false, pos: [50, 34] },
      { id: 1, type: 'farm', ports: [6, 8], adjacentCities: [0], pos: [50, 86] },
    ],
  },
  {
    code: 'S',
    count: 2,
    edges: ['city', 'city', 'road', 'city'],
    visual: { cities: [{ sides: ['N', 'E', 'W'], pennant: true }], roads: [['S', 'C_SOUTH']] },
    features: [
      { id: 0, type: 'city', ports: [1, 4, 10], pennant: true, pos: [50, 34] },
      { id: 1, type: 'road', ports: [7], pos: [50, 84] },
      { id: 2, type: 'farm', ports: [6], adjacentCities: [0], pos: [78, 86] },
      { id: 3, type: 'farm', ports: [8], adjacentCities: [0], pos: [22, 86] },
    ],
  },
  {
    code: 'T',
    count: 1,
    edges: ['city', 'city', 'road', 'city'],
    visual: { cities: [{ sides: ['N', 'E', 'W'], pennant: false }], roads: [['S', 'C_SOUTH']] },
    features: [
      { id: 0, type: 'city', ports: [1, 4, 10], pennant: false, pos: [50, 34] },
      { id: 1, type: 'road', ports: [7], pos: [50, 84] },
      { id: 2, type: 'farm', ports: [6], adjacentCities: [0], pos: [78, 86] },
      { id: 3, type: 'farm', ports: [8], adjacentCities: [0], pos: [22, 86] },
    ],
  },
  {
    code: 'U',
    count: 8,
    edges: ['road', 'field', 'road', 'field'],
    visual: { roads: [['N', 'S']] },
    features: [
      { id: 0, type: 'road', ports: [1, 7], pos: [50, 50] },
      { id: 1, type: 'farm', ports: [2, 3, 5, 6], adjacentCities: [], pos: [80, 50] },
      { id: 2, type: 'farm', ports: [0, 8, 9, 11], adjacentCities: [], pos: [20, 50] },
    ],
  },
  {
    code: 'V',
    count: 9,
    edges: ['field', 'field', 'road', 'road'],
    visual: { roads: [['S', 'W']] },
    features: [
      { id: 0, type: 'road', ports: [7, 10], pos: [36, 64] },
      { id: 1, type: 'farm', ports: [0, 2, 3, 5, 6, 11], adjacentCities: [], pos: [66, 36] },
      { id: 2, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [16, 84] },
    ],
  },
  {
    code: 'W',
    count: 4,
    edges: ['field', 'road', 'road', 'road'],
    visual: { roads: [['E', 'C'], ['S', 'C'], ['W', 'C']], junction: true },
    features: [
      { id: 0, type: 'road', ports: [4], pos: [78, 50] },
      { id: 1, type: 'road', ports: [7], pos: [50, 80] },
      { id: 2, type: 'road', ports: [10], pos: [22, 50] },
      { id: 3, type: 'farm', ports: [0, 2, 3, 11], adjacentCities: [], pos: [50, 22] },
      { id: 4, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [80, 80] },
      { id: 5, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [20, 80] },
    ],
  },
  {
    code: 'X',
    count: 1,
    edges: ['road', 'road', 'road', 'road'],
    visual: { roads: [['N', 'C'], ['E', 'C'], ['S', 'C'], ['W', 'C']], junction: true },
    features: [
      { id: 0, type: 'road', ports: [1], pos: [50, 20] },
      { id: 1, type: 'road', ports: [4], pos: [80, 50] },
      { id: 2, type: 'road', ports: [7], pos: [50, 80] },
      { id: 3, type: 'road', ports: [10], pos: [20, 50] },
      { id: 4, type: 'farm', ports: [2, 3], adjacentCities: [], pos: [80, 20] },
      { id: 5, type: 'farm', ports: [5, 6], adjacentCities: [], pos: [80, 80] },
      { id: 6, type: 'farm', ports: [8, 9], adjacentCities: [], pos: [20, 80] },
      { id: 7, type: 'farm', ports: [0, 11], adjacentCities: [], pos: [20, 20] },
    ],
  },
];

export const BASE_EXPANSION = {
  id: 'base',
  name: '基礎版 (Base Game)',
  nameEn: 'Base Game',
  description: '72 塊經典卡卡頌標準板塊：城堡、道路、修道院與農田計分。',
  required: true,
  tileCount: 72,
  tiles: BASE_TILES,
};
