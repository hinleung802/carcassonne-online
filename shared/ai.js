import {
  getRecallableAbbot,
  getValidMeeplePlacements,
  getValidPlacements,
  traceFeature,
} from './engine.js';
import { coordKey, getRotatedFeatures } from './tiles.js';

/**
 * Choose a smart tile placement `{ x, y, rotation }` for an AI player.
 */
export function chooseAITilePlacement(state, playerId) {
  const placements = getValidPlacements(state, state.currentTile);
  if (placements.length === 0) return null;

  let best = placements[0];
  let bestScore = -Infinity;

  for (const move of placements) {
    const key = coordKey(move.x, move.y);
    state.board[key] = {
      x: move.x,
      y: move.y,
      code: state.currentTile,
      rotation: move.rotation,
      meeples: [],
    };

    let score = Math.random() * 0.8;
    const feats = getRotatedFeatures(state.currentTile, move.rotation, state.expansions);

    for (const f of feats) {
      if (f.type === 'farm') continue;
      const traced = traceFeature(state, move.x, move.y, f.id);
      if (!traced) continue;

      const myW = traced.meeples
        .filter((m) => m.playerId === playerId)
        .reduce((s, m) => s + (m.kind === 'big' ? 2 : 1), 0);
      const oppW =
        traced.meeples.reduce((s, m) => s + (m.kind === 'big' ? 2 : 1), 0) - myW;

      if (f.type === 'city') {
        const mult = traced.hasCathedral ? 3 : 2;
        const val = (traced.tiles.size + traced.pennants) * mult;
        if (traced.isComplete) {
          if (myW > 0 && myW >= oppW) score += val * 3 + 6;
          else if (oppW > 0 && myW === 0) score -= val * 2;
          else score += val * 1.4;
        } else {
          if (myW > 0) score += 3 + (f.pennant ? 3 : 0) + (f.hasCathedral ? 4 : 0);
          else if (oppW > 0) score -= 1.5;
        }
      } else if (f.type === 'road') {
        const val = traced.tiles.size * (traced.hasInn ? 2 : 1);
        if (traced.isComplete) {
          if (myW > 0 && myW >= oppW) score += val * 2.5 + 3;
          else if (oppW > 0 && myW === 0) score -= val * 1.5;
          else score += val * 1.2;
        } else if (myW > 0) {
          score += 1.5 + (f.hasInn ? 2 : 0);
        }
      } else if (f.type === 'monastery' || f.type === 'garden') {
        score += traced.surrounding * 1.4;
      }
    }

    // Check if this tile helps any nearby monastery or garden
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue;
        const nt = state.board[coordKey(move.x + dx, move.y + dy)];
        if (!nt) continue;
        for (const m of nt.meeples) {
          if (m.type === 'monastery' || m.type === 'garden') {
            if (m.playerId === playerId) score += 4;
            else score -= 2.5;
          }
        }
      }
    }

    delete state.board[key];

    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }

  return best;
}

/**
 * Choose a meeple action for an AI player:
 * returns `{ action: 'place', featureId, kind }`, `{ action: 'recall_abbot' }`, or `{ action: 'pass' }`.
 */
export function chooseAIMeepleAction(state, playerId) {
  const options = getValidMeeplePlacements(state);
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return { action: 'pass' };

  const { x, y } = state.lastPlacedCoord;
  let best = null;
  let bestScore = 1.5;

  for (const opt of options) {
    const traced = traceFeature(state, x, y, opt.featureId);
    if (!traced) continue;

    let score = 0;
    let kind = opt.allowedKinds[0];

    if (opt.type === 'garden') {
      score = 9 + traced.surrounding;
      kind = 'abbot';
    } else if (opt.type === 'monastery') {
      score = 10 + traced.surrounding;
      kind = opt.allowedKinds.includes('abbot') ? 'abbot' : 'normal';
    } else if (opt.type === 'city') {
      const mult = traced.hasCathedral ? 3 : 2;
      const potential = (traced.tiles.size + traced.pennants) * mult;
      score = traced.isComplete ? 12 + potential : 5 + potential * 0.6;
      if (player.meeples <= 1 && !traced.isComplete && !player.bigMeeples) score -= 4;
      // Save Big Meeple for large/valuable cities or when low on normal meeples
      if (
        opt.allowedKinds.includes('big') &&
        (traced.hasCathedral || traced.pennants > 0 || player.meeples === 0)
      ) {
        kind = 'big';
      } else if (opt.allowedKinds.includes('normal')) {
        kind = 'normal';
      }
    } else if (opt.type === 'road') {
      const val = traced.tiles.size * (traced.hasInn ? 2 : 1);
      score = traced.isComplete ? 7 + val : 2.5 + val * 0.4;
      if (player.meeples <= 2 && !traced.isComplete) score -= 3;
      kind = opt.allowedKinds.includes('normal') ? 'normal' : opt.allowedKinds[0];
    } else if (opt.type === 'farm') {
      const hasAdjCity = traced.nodes.some(
        (n) => n.feature.adjacentCities && n.feature.adjacentCities.length > 0
      );
      if (hasAdjCity && player.meeples >= 3 && state.deck.length < 48) {
        score = 4.5;
        kind = opt.allowedKinds.includes('normal') ? 'normal' : 'big';
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = { action: 'place', featureId: opt.featureId, kind };
    }
  }

  if (best) return best;

  // Consider recalling Abbot if we didn't place a meeple and it's worth >= 5 pts
  const recallable = getRecallableAbbot(state, playerId);
  if (recallable && (recallable.currentPoints >= 6 || state.deck.length < 10)) {
    return { action: 'recall_abbot' };
  }

  return { action: 'pass' };
}

// Backwards-compatible helper
export function chooseAIMeeplePlacement(state, playerId) {
  const res = chooseAIMeepleAction(state, playerId);
  return res.action === 'place' ? res.featureId : null;
}
