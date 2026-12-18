import { buildDeck, getTileDef } from './expansions/registry.js';
import {
  DIRS,
  OPPOSITE_PORT,
  coordKey,
  getRotatedEdges,
  getRotatedFeatures,
  portToDir,
} from './tiles.js';

export const PLAYER_COLORS = [
  { id: 'red', name: '紅', hex: '#c0392b', light: '#f5b7b1' },
  { id: 'blue', name: '藍', hex: '#2471a3', light: '#aed6f1' },
  { id: 'green', name: '綠', hex: '#1e8449', light: '#a9dfbf' },
  { id: 'yellow', name: '黃', hex: '#d4ac0d', light: '#f9e79f' },
  { id: 'black', name: '黑', hex: '#2c3e50', light: '#aeb6bf' },
  { id: 'purple', name: '紫', hex: '#7d3c98', light: '#d7bde2' },
];

export const STARTING_MEEPLES = 7;

/**
 * Create a fresh Carcassonne game state.
 */
export function createGame({
  players,
  expansions = ['base'],
  rng = Math.random,
}) {
  const enabledExpansions = Array.from(new Set(['base', ...expansions]));
  const useIC = enabledExpansions.includes('inns_cathedrals');
  const useAbbot = enabledExpansions.includes('abbot');
  const { startTileCode, deck } = buildDeck(enabledExpansions, rng);

  const gamePlayers = players.map((p, idx) => ({
    id: p.id,
    name: p.name,
    isAI: Boolean(p.isAI),
    color: p.color || PLAYER_COLORS[idx % PLAYER_COLORS.length].id,
    score: 0,
    meeples: STARTING_MEEPLES,
    bigMeeples: useIC ? 1 : 0,
    abbots: useAbbot ? 1 : 0,
    scoreBreakdown: {
      city: 0,
      road: 0,
      monastery: 0,
      farm: 0,
    },
  }));

  const board = {};
  board[coordKey(0, 0)] = {
    x: 0,
    y: 0,
    code: startTileCode,
    rotation: 0,
    meeples: [], // [{ playerId, featureId, type, kind: 'normal'|'big'|'abbot' }]
  };

  let riverState = null;
  if (enabledExpansions.includes('river')) {
    riverState = {
      openX: 0,
      openY: 0,
      exitDir: 2, // R_SRC faces South
      lastTurn: 0,
    };
  }

  const activeNames = [];
  if (enabledExpansions.includes('river')) activeNames.push('河流');
  if (useIC) activeNames.push('旅館與大教堂');
  if (useAbbot) activeNames.push('修道院長');
  const expSuffix = activeNames.length ? `（已啟用：${activeNames.join('、')}）` : '';

  const state = {
    expansions: enabledExpansions,
    players: gamePlayers,
    board,
    deck,
    currentTile: null,
    currentPlayerIndex: 0,
    phase: 'place_tile', // 'place_tile' | 'place_meeple' | 'game_over'
    lastPlacedCoord: { x: 0, y: 0 },
    riverState,
    turnNumber: 1,
    log: [
      {
        turn: 0,
        text: `遊戲開始！${expSuffix}`,
        type: 'system',
      },
    ],
    finalScoringEvents: [],
  };

  drawNextPlayableTile(state);
  return state;
}

/**
 * Draw the next tile that has at least one legal placement.
 */
export function drawNextPlayableTile(state) {
  while (state.deck.length > 0) {
    const code = state.deck.shift();
    const placements = getValidPlacements(state, code);
    if (placements.length > 0) {
      state.currentTile = code;
      state.phase = 'place_tile';
      return code;
    }
    state.log.push({
      turn: state.turnNumber,
      text: `板塊 ${code} 無合法位置，自動棄置並重抽。`,
      type: 'system',
    });
  }

  state.currentTile = null;
  finishGame(state);
  return null;
}

/**
 * Check if placing `code` with `rotation` at `(x, y)` is legal.
 */
export function isValidPlacement(state, code, x, y, rotation) {
  const key = coordKey(x, y);
  if (state.board[key]) return false;

  const def = getTileDef(code);
  const edges = getRotatedEdges(code, rotation);

  // River expansion placement constraints
  if (def.riverRole && state.riverState) {
    const rs = state.riverState;
    const expectedX = rs.openX + DIRS[rs.exitDir].dx;
    const expectedY = rs.openY + DIRS[rs.exitDir].dy;
    if (x !== expectedX || y !== expectedY) return false;

    const requiredInDir = DIRS[rs.exitDir].opp;
    if (edges[requiredInDir] !== 'river') return false;

    if (def.riverRole === 'middle') {
      const otherRiverDir = edges.findIndex((e, d) => e === 'river' && d !== requiredInDir);
      if (otherRiverDir === -1) return false;

      let turn = 0;
      if (otherRiverDir === (rs.exitDir + 1) % 4) turn = 1;
      else if (otherRiverDir === (rs.exitDir + 3) % 4) turn = -1;

      if (turn !== 0 && rs.lastTurn !== 0 && turn === rs.lastTurn) {
        return false;
      }

      const nextX = x + DIRS[otherRiverDir].dx;
      const nextY = y + DIRS[otherRiverDir].dy;
      if (state.board[coordKey(nextX, nextY)]) {
        return false;
      }
    }
  }

  let hasNeighbor = false;
  for (let d = 0; d < 4; d++) {
    const nx = x + DIRS[d].dx;
    const ny = y + DIRS[d].dy;
    const neighbor = state.board[coordKey(nx, ny)];
    if (!neighbor) continue;

    hasNeighbor = true;
    const neighborEdges = getRotatedEdges(neighbor.code, neighbor.rotation);
    if (edges[d] !== neighborEdges[DIRS[d].opp]) {
      return false;
    }
  }

  return hasNeighbor;
}

/**
 * Returns all valid placements `{ x, y, rotation }` for a given tile code.
 */
export function getValidPlacements(state, code) {
  const candidates = new Set();

  if (getTileDef(code).riverRole && state.riverState) {
    const rs = state.riverState;
    const tx = rs.openX + DIRS[rs.exitDir].dx;
    const ty = rs.openY + DIRS[rs.exitDir].dy;
    candidates.add(coordKey(tx, ty));
  } else {
    for (const tile of Object.values(state.board)) {
      for (const d of DIRS) {
        const nk = coordKey(tile.x + d.dx, tile.y + d.dy);
        if (!state.board[nk]) {
          candidates.add(nk);
        }
      }
    }
  }

  const valid = [];
  for (const key of candidates) {
    const [x, y] = key.split(',').map(Number);
    for (let rotation = 0; rotation < 4; rotation++) {
      if (isValidPlacement(state, code, x, y, rotation)) {
        valid.push({ x, y, rotation });
      }
    }
  }
  return valid;
}

/**
 * Traverse a connected feature (city, road, farm, monastery, or garden).
 */
export function traceFeature(state, startX, startY, startFeatureId) {
  const startKey = coordKey(startX, startY);
  const startTile = state.board[startKey];
  if (!startTile) return null;

  const startFeatures = getRotatedFeatures(startTile.code, startTile.rotation, state.expansions);
  const startFeat = startFeatures.find((f) => f.id === startFeatureId);
  if (!startFeat) return null;

  if (startFeat.type === 'monastery' || startFeat.type === 'garden') {
    let surrounding = 0;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (state.board[coordKey(startX + dx, startY + dy)]) {
          surrounding++;
        }
      }
    }
    const meeples = startTile.meeples
      .filter((m) => m.featureId === startFeatureId)
      .map((m) => ({ ...m, x: startX, y: startY, key: startKey }));
    return {
      type: startFeat.type,
      nodes: [{ x: startX, y: startY, key: startKey, featureId: startFeatureId, feature: startFeat }],
      tiles: new Set([startKey]),
      openPorts: 9 - surrounding,
      isComplete: surrounding === 9,
      surrounding,
      pennants: 0,
      hasInn: false,
      hasCathedral: false,
      meeples,
    };
  }

  const visitedNodes = new Set();
  const queue = [{ x: startX, y: startY, featureId: startFeatureId }];
  const nodes = [];
  const tiles = new Set();
  const meeples = [];
  let openPorts = 0;
  let pennants = 0;
  let hasInn = false;
  let hasCathedral = false;

  while (queue.length > 0) {
    const { x, y, featureId } = queue.shift();
    const nodeKey = `${x},${y}:${featureId}`;
    if (visitedNodes.has(nodeKey)) continue;
    visitedNodes.add(nodeKey);

    const key = coordKey(x, y);
    const tile = state.board[key];
    if (!tile) continue;

    const features = getRotatedFeatures(tile.code, tile.rotation, state.expansions);
    const feat = features.find((f) => f.id === featureId);
    if (!feat) continue;

    nodes.push({ x, y, key, featureId, feature: feat });
    tiles.add(key);
    if (feat.pennant) pennants++;
    if (feat.hasInn) hasInn = true;
    if (feat.hasCathedral) hasCathedral = true;

    for (const m of tile.meeples) {
      if (m.featureId === featureId) {
        meeples.push({ ...m, x, y, key });
      }
    }

    for (const port of feat.ports) {
      const dir = portToDir(port);
      const nx = x + DIRS[dir].dx;
      const ny = y + DIRS[dir].dy;
      const neighbor = state.board[coordKey(nx, ny)];

      if (!neighbor) {
        openPorts++;
        continue;
      }

      const targetPort = OPPOSITE_PORT[port];
      const neighborFeatures = getRotatedFeatures(neighbor.code, neighbor.rotation, state.expansions);
      const matchingFeat = neighborFeatures.find(
        (nf) => nf.type === feat.type && nf.ports.includes(targetPort)
      );

      if (matchingFeat) {
        const nextNodeKey = `${nx},${ny}:${matchingFeat.id}`;
        if (!visitedNodes.has(nextNodeKey)) {
          queue.push({ x: nx, y: ny, featureId: matchingFeat.id });
        }
      }
    }
  }

  return {
    type: startFeat.type,
    nodes,
    tiles,
    openPorts,
    isComplete: startFeat.type !== 'farm' && openPorts === 0,
    pennants,
    hasInn,
    hasCathedral,
    meeples,
  };
}

/**
 * Find the player's currently placed Abbot on the board (if any) for early recall.
 */
export function getRecallableAbbot(state, playerId) {
  if (!state.expansions.includes('abbot')) return null;
  for (const tile of Object.values(state.board)) {
    for (const m of tile.meeples) {
      if (m.playerId === playerId && m.kind === 'abbot') {
        const traced = traceFeature(state, tile.x, tile.y, m.featureId);
        return {
          x: tile.x,
          y: tile.y,
          featureId: m.featureId,
          type: m.type,
          currentPoints: traced ? traced.surrounding : 1,
        };
      }
    }
  }
  return null;
}

/**
 * Returns valid meeple placements on the most recently placed tile,
 * including which piece kinds ('normal', 'big', 'abbot') can be placed on each feature.
 */
export function getValidMeeplePlacements(state) {
  if (state.phase !== 'place_meeple' || !state.lastPlacedCoord) return [];

  const player = state.players[state.currentPlayerIndex];
  if (!player) return [];

  const { x, y } = state.lastPlacedCoord;
  const tile = state.board[coordKey(x, y)];
  if (!tile) return [];

  const features = getRotatedFeatures(tile.code, tile.rotation, state.expansions);
  const options = [];

  for (const feat of features) {
    const traced = traceFeature(state, x, y, feat.id);
    if (!traced || traced.meeples.length > 0) continue;

    const allowedKinds = [];
    if (feat.type === 'garden') {
      if (player.abbots > 0) allowedKinds.push('abbot');
    } else if (feat.type === 'monastery') {
      if (player.meeples > 0) allowedKinds.push('normal');
      if (player.bigMeeples > 0) allowedKinds.push('big');
      if (player.abbots > 0) allowedKinds.push('abbot');
    } else {
      if (player.meeples > 0) allowedKinds.push('normal');
      if (player.bigMeeples > 0) allowedKinds.push('big');
    }

    if (allowedKinds.length > 0) {
      options.push({
        featureId: feat.id,
        type: feat.type,
        pos: feat.pos,
        allowedKinds,
      });
    }
  }

  return options;
}

/**
 * Place the current tile at (x, y, rotation).
 */
export function placeTile(state, playerId, x, y, rotation) {
  if (state.phase !== 'place_tile') {
    throw new Error('Not in tile placement phase.');
  }
  const currentPlayer = state.players[state.currentPlayerIndex];
  if (currentPlayer.id !== playerId) {
    throw new Error('Not your turn.');
  }
  if (!state.currentTile) {
    throw new Error('No tile to place.');
  }
  if (!isValidPlacement(state, state.currentTile, x, y, rotation)) {
    throw new Error('Invalid tile placement.');
  }

  const code = state.currentTile;
  const def = getTileDef(code);
  const r = ((rotation % 4) + 4) % 4;

  state.board[coordKey(x, y)] = {
    x,
    y,
    code,
    rotation: r,
    meeples: [],
  };
  state.lastPlacedCoord = { x, y };

  if (def.riverRole && state.riverState) {
    if (def.riverRole === 'lake') {
      state.riverState = null;
    } else {
      const rs = state.riverState;
      const edges = getRotatedEdges(code, r);
      const inDir = DIRS[rs.exitDir].opp;
      const newExitDir = edges.findIndex((e, d) => e === 'river' && d !== inDir);

      let turn = 0;
      if (newExitDir === (rs.exitDir + 1) % 4) turn = 1;
      else if (newExitDir === (rs.exitDir + 3) % 4) turn = -1;

      state.riverState = {
        openX: x,
        openY: y,
        exitDir: newExitDir,
        lastTurn: turn,
      };
    }
  }

  state.phase = 'place_meeple';

  // Auto-resolve only if player has neither valid meeple placements nor a recallable Abbot
  const meepleOptions = getValidMeeplePlacements(state);
  const recallable = getRecallableAbbot(state, playerId);
  if (meepleOptions.length === 0 && !recallable) {
    return resolveAfterMeeplePhase(state);
  }

  return { events: [], phase: state.phase };
}

/**
 * Place a meeple (`kind`: 'normal' | 'big' | 'abbot') on `featureId`, or pass (`featureId === null`).
 */
export function placeMeeple(state, playerId, featureId, kind = 'normal') {
  if (state.phase !== 'place_meeple') {
    throw new Error('Not in meeple placement phase.');
  }
  const currentPlayer = state.players[state.currentPlayerIndex];
  if (currentPlayer.id !== playerId) {
    throw new Error('Not your turn.');
  }

  if (featureId !== null && featureId !== undefined) {
    const validOptions = getValidMeeplePlacements(state);
    const chosen = validOptions.find((o) => o.featureId === featureId);
    if (!chosen) {
      throw new Error('Invalid meeple placement.');
    }

    const chosenKind = chosen.allowedKinds.includes(kind) ? kind : chosen.allowedKinds[0];
    if (!chosenKind) {
      throw new Error('Selected piece type cannot be placed here.');
    }

    const { x, y } = state.lastPlacedCoord;
    const tile = state.board[coordKey(x, y)];
    tile.meeples.push({
      playerId,
      featureId: chosen.featureId,
      type: chosen.type,
      kind: chosenKind,
    });

    if (chosenKind === 'big') currentPlayer.bigMeeples -= 1;
    else if (chosenKind === 'abbot') currentPlayer.abbots -= 1;
    else currentPlayer.meeples -= 1;

    const labelMap = {
      city: '城堡',
      road: '道路',
      monastery: '修道院',
      garden: '花園',
      farm: '農田',
    };
    const pieceLabel =
      chosenKind === 'big' ? '大米寶' : chosenKind === 'abbot' ? '修道院長' : '米寶';
    state.log.push({
      turn: state.turnNumber,
      text: `${currentPlayer.name} 喺${labelMap[chosen.type]}放置咗${pieceLabel}。`,
      type: 'action',
    });
  }

  return resolveAfterMeeplePhase(state);
}

/**
 * Recall the player's placed Abbot instead of placing a meeple this turn.
 */
export function recallAbbot(state, playerId) {
  if (state.phase !== 'place_meeple') {
    throw new Error('Not in meeple placement phase.');
  }
  const currentPlayer = state.players[state.currentPlayerIndex];
  if (currentPlayer.id !== playerId) {
    throw new Error('Not your turn.');
  }

  const target = getRecallableAbbot(state, playerId);
  if (!target) {
    throw new Error('No Abbot on the board to recall.');
  }

  const key = coordKey(target.x, target.y);
  const tile = state.board[key];
  const idx = tile.meeples.findIndex(
    (m) => m.playerId === playerId && m.kind === 'abbot'
  );
  if (idx !== -1) {
    tile.meeples.splice(idx, 1);
    currentPlayer.abbots += 1;
    currentPlayer.score += target.currentPoints;
    currentPlayer.scoreBreakdown.monastery += target.currentPoints;
    const loc = target.type === 'garden' ? '花園' : '修道院';
    state.log.push({
      turn: state.turnNumber,
      text: `${currentPlayer.name} 主動收回${loc}嘅修道院長，即時獲得 +${target.currentPoints} 分！`,
      type: 'score',
    });
  }

  return resolveAfterMeeplePhase(state);
}

function returnMeepleToPlayer(state, m) {
  const tile = state.board[m.key];
  if (!tile) return;
  const idx = tile.meeples.findIndex(
    (tm) => tm.playerId === m.playerId && tm.featureId === m.featureId && tm.kind === m.kind
  );
  if (idx !== -1) {
    const removed = tile.meeples.splice(idx, 1)[0];
    const p = state.players.find((pl) => pl.id === m.playerId);
    if (p) {
      if (removed.kind === 'big') p.bigMeeples += 1;
      else if (removed.kind === 'abbot') p.abbots += 1;
      else p.meeples += 1;
    }
  }
}

/**
 * Award points to player(s) with the highest weighted meeple strength on a feature.
 * Big Meeple counts as 2, normal/abbot counts as 1.
 */
function awardMajority(state, meeples, points, category, description, returnMeeples = true) {
  if (meeples.length === 0) return null;

  if (points <= 0) {
    if (returnMeeples) {
      for (const m of meeples) returnMeepleToPlayer(state, m);
    }
    return null;
  }

  const weights = {};
  for (const m of meeples) {
    const w = m.kind === 'big' ? 2 : 1;
    weights[m.playerId] = (weights[m.playerId] || 0) + w;
  }
  const maxWeight = Math.max(...Object.values(weights));
  const winners = Object.keys(weights).filter((pid) => weights[pid] === maxWeight);

  const winnerNames = [];
  for (const pid of winners) {
    const p = state.players.find((pl) => pl.id === pid);
    if (p) {
      p.score += points;
      p.scoreBreakdown[category] += points;
      winnerNames.push(p.name);
    }
  }

  if (returnMeeples) {
    for (const m of meeples) returnMeepleToPlayer(state, m);
  }

  const event = {
    category,
    points,
    winners,
    winnerNames,
    description,
  };
  state.log.push({
    turn: state.turnNumber,
    text: `${winnerNames.join('、')} ${description}，獲得 +${points} 分！`,
    type: 'score',
  });
  return event;
}

/**
 * Score completed roads, cities, monasteries, and gardens triggered by the last placed tile.
 */
function resolveAfterMeeplePhase(state) {
  const events = [];
  const { x, y } = state.lastPlacedCoord;
  const tile = state.board[coordKey(x, y)];
  const features = getRotatedFeatures(tile.code, tile.rotation, state.expansions);

  const scoredSignatures = new Set();

  for (const feat of features) {
    if (feat.type !== 'city' && feat.type !== 'road') continue;

    const traced = traceFeature(state, x, y, feat.id);
    if (!traced || !traced.isComplete || traced.meeples.length === 0) continue;

    const sig =
      `${feat.type}:` +
      Array.from(traced.tiles).sort().join('|') +
      ':' +
      traced.nodes.map((n) => `${n.key}:${n.featureId}`).sort().join(',');
    if (scoredSignatures.has(sig)) continue;
    scoredSignatures.add(sig);

    if (feat.type === 'road') {
      const perTile = traced.hasInn ? 2 : 1;
      const pts = traced.tiles.size * perTile;
      const innNote = traced.hasInn ? '（含旅館加倍！）' : '';
      const ev = awardMajority(
        state,
        traced.meeples,
        pts,
        'road',
        `完成咗一條 ${traced.tiles.size} 格道路${innNote}`
      );
      if (ev) events.push(ev);
    } else if (feat.type === 'city') {
      const perTile = traced.hasCathedral ? 3 : 2;
      const pts = (traced.tiles.size + traced.pennants) * perTile;
      const notes = [];
      if (traced.pennants > 0) notes.push(`${traced.pennants} 個盾牌`);
      if (traced.hasCathedral) notes.push('大教堂 ×3');
      const noteStr = notes.length ? `（${notes.join('、')}）` : '';
      const ev = awardMajority(
        state,
        traced.meeples,
        pts,
        'city',
        `完成咗一座 ${traced.tiles.size} 格城堡${noteStr}`
      );
      if (ev) events.push(ev);
    }
  }

  // Check monasteries & gardens in the 3x3 neighborhood around (x, y)
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const mx = x + dx;
      const my = y + dy;
      const mTile = state.board[coordKey(mx, my)];
      if (!mTile) continue;

      const mFeats = getRotatedFeatures(mTile.code, mTile.rotation, state.expansions);
      for (const mf of mFeats) {
        if (mf.type !== 'monastery' && mf.type !== 'garden') continue;
        const traced = traceFeature(state, mx, my, mf.id);
        if (traced && traced.isComplete && traced.meeples.length > 0) {
          const label = mf.type === 'garden' ? '花園' : '修道院';
          const ev = awardMajority(
            state,
            traced.meeples,
            9,
            'monastery',
            `完成咗一座${label}`
          );
          if (ev) events.push(ev);
        }
      }
    }
  }

  // Advance turn
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.turnNumber += 1;
  drawNextPlayableTile(state);

  return { events, phase: state.phase };
}

/**
 * End-game scoring: incomplete roads, cities, monasteries/gardens, and all farms.
 * Incomplete Inn roads and incomplete Cathedral cities score 0 points!
 */
export function finishGame(state) {
  state.phase = 'game_over';
  const events = [];

  // 1. Identify every completed city on the board (for farm scoring)
  const cityComponentOfNode = new Map();
  const completedCityIds = new Set();
  let nextCityId = 1;

  for (const tile of Object.values(state.board)) {
    const feats = getRotatedFeatures(tile.code, tile.rotation, state.expansions);
    for (const f of feats) {
      if (f.type !== 'city') continue;
      const nodeKey = `${tile.x},${tile.y}:${f.id}`;
      if (cityComponentOfNode.has(nodeKey)) continue;

      const traced = traceFeature(state, tile.x, tile.y, f.id);
      const cid = nextCityId++;
      for (const n of traced.nodes) {
        cityComponentOfNode.set(`${n.x},${n.y}:${n.featureId}`, cid);
      }
      if (traced.isComplete) {
        completedCityIds.add(cid);
      }
    }
  }

  // 2. Score remaining incomplete roads, cities, monasteries/gardens, and farms
  const visitedFinal = new Set();

  for (const tile of Object.values(state.board)) {
    const feats = getRotatedFeatures(tile.code, tile.rotation, state.expansions);
    for (const f of feats) {
      const nodeKey = `${tile.x},${tile.y}:${f.id}`;
      if (visitedFinal.has(nodeKey)) continue;

      const traced = traceFeature(state, tile.x, tile.y, f.id);
      for (const n of traced.nodes) {
        visitedFinal.add(`${n.x},${n.y}:${n.featureId}`);
      }

      if (traced.meeples.length === 0) continue;

      if (f.type === 'road') {
        if (traced.hasInn) {
          state.log.push({
            turn: state.turnNumber,
            text: `終局：一條未完成嘅旅館道路（${traced.tiles.size} 格）計 0 分。`,
            type: 'system',
          });
          continue;
        }
        const pts = traced.tiles.size;
        const ev = awardMajority(
          state,
          traced.meeples,
          pts,
          'road',
          `終局結算未完成道路（${traced.tiles.size} 格）`,
          false
        );
        if (ev) events.push(ev);
      } else if (f.type === 'city') {
        if (traced.hasCathedral) {
          state.log.push({
            turn: state.turnNumber,
            text: `終局：一座未完成嘅大教堂城堡（${traced.tiles.size} 格）計 0 分。`,
            type: 'system',
          });
          continue;
        }
        const pts = traced.tiles.size + traced.pennants;
        const ev = awardMajority(
          state,
          traced.meeples,
          pts,
          'city',
          `終局結算未完成城堡（${traced.tiles.size} 格）`,
          false
        );
        if (ev) events.push(ev);
      } else if (f.type === 'monastery' || f.type === 'garden') {
        const pts = traced.surrounding;
        const label = f.type === 'garden' ? '花園' : '修道院';
        const ev = awardMajority(
          state,
          traced.meeples,
          pts,
          'monastery',
          `終局結算${label}（周圍 ${pts} 格）`,
          false
        );
        if (ev) events.push(ev);
      } else if (f.type === 'farm') {
        const adjacentCompleted = new Set();
        for (const n of traced.nodes) {
          const adjCities = n.feature.adjacentCities || [];
          for (const localCityId of adjCities) {
            const cid = cityComponentOfNode.get(`${n.x},${n.y}:${localCityId}`);
            if (cid && completedCityIds.has(cid)) {
              adjacentCompleted.add(cid);
            }
          }
        }
        if (adjacentCompleted.size > 0) {
          const pts = adjacentCompleted.size * 3;
          const ev = awardMajority(
            state,
            traced.meeples,
            pts,
            'farm',
            `終局農田結算（供應 ${adjacentCompleted.size} 座已完成城堡）`,
            false
          );
          if (ev) events.push(ev);
        }
      }
    }
  }

  state.finalScoringEvents = events;
  state.log.push({
    turn: state.turnNumber,
    text: '遊戲結束！已完成所有終局計分。',
    type: 'system',
  });
}

/**
 * Produce a clean public state snapshot for clients.
 */
export function getPublicState(state) {
  const activePlayer = state.players[state.currentPlayerIndex];
  return {
    expansions: state.expansions,
    players: state.players,
    board: state.board,
    tilesRemaining: state.deck.length,
    currentTile: state.currentTile,
    currentPlayerIndex: state.currentPlayerIndex,
    phase: state.phase,
    lastPlacedCoord: state.lastPlacedCoord,
    riverState: state.riverState,
    turnNumber: state.turnNumber,
    validPlacements:
      state.phase === 'place_tile' && state.currentTile
        ? getValidPlacements(state, state.currentTile)
        : [],
    validMeeples:
      state.phase === 'place_meeple' ? getValidMeeplePlacements(state) : [],
    recallableAbbot:
      state.phase === 'place_meeple' && activePlayer
        ? getRecallableAbbot(state, activePlayer.id)
        : null,
    log: state.log.slice(-45),
    finalScoringEvents: state.finalScoringEvents,
  };
}
