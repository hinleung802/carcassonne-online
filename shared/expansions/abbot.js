/**
 * Carcassonne Mini-Expansion: The Abbot (修道院長).
 *
 * Rules:
 * - Each player receives 1 Abbot meeple (`kind: 'abbot'`).
 * - Selected tiles gain a Garden feature (`type: 'garden'`) in their meadow.
 * - The Abbot can ONLY be placed on a Monastery or a Garden (normal/big meeples cannot go on Gardens).
 * - Gardens score identically to Monasteries (9 pts when surrounded by 8 tiles; end-game 1 pt per tile in 3x3).
 * - Early Recall: If you do NOT place any meeple on your turn, you may recall your Abbot from the board
 *   to immediately score its current 3x3 neighborhood points and return it to your supply!
 */

export const GARDEN_TILE_POSITIONS = {
  E: [26, 70],
  H: [50, 26],
  I: [26, 74],
  J: [26, 56],
  K: [74, 56],
  M: [74, 74],
  N: [74, 74],
  R: [26, 82],
  U: [78, 28],
  V: [72, 28],
};

export const ABBOT_FEATURE_ID = 99;

export const ABBOT_EXPANSION = {
  id: 'abbot',
  name: '修道院長 (The Abbot)',
  nameEn: 'The Abbot',
  description: '每人 1 隻修道院長米寶＋10 塊板塊新增花園！可放於修道院或花園，並可隨時主動收回即時攞分。',
  required: false,
  tileCount: 0,
  tiles: [],
};
