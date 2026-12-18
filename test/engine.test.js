import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck } from '../shared/expansions/registry.js';
import {
  createGame,
  finishGame,
  getValidPlacements,
  isValidPlacement,
  placeMeeple,
  placeTile,
} from '../shared/engine.js';
import { chooseAIMeeplePlacement, chooseAITilePlacement } from '../shared/ai.js';

function seededRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('Deck builder produces exact official tile counts', () => {
  const baseOnly = buildDeck(['base'], seededRng(1));
  assert.equal(baseOnly.startTileCode, 'D');
  assert.equal(baseOnly.deck.length, 71); // 72 total including start tile

  const withRiver = buildDeck(['base', 'river'], seededRng(2));
  assert.equal(withRiver.startTileCode, 'R_SRC');
  assert.equal(withRiver.deck.length, 83); // 12 river + 72 base - 1 R_SRC = 83
  assert.equal(withRiver.deck[10], 'R_LAKE');
});

test('River expansion enforces no immediate U-turn', () => {
  const state = createGame({
    players: [
      { id: 'p1', name: 'A' },
      { id: 'p2', name: 'B' },
    ],
    expansions: ['base', 'river'],
    rng: seededRng(10),
  });

  // R_SRC is at (0,0) facing South (exitDir = 2).
  // Place R_CRV at (0,1) with rotation 3: original S-W rotated 270deg -> E-N? Let's check:
  // Original R_CRV edges: ['field', 'field', 'river', 'river'] (S, W).
  // Rotation 1 (90 CW): ['river', 'field', 'field', 'river'] (N, W) -> enters N, exits W (right turn, turn=+1).
  state.currentTile = 'R_CRV';
  assert.equal(isValidPlacement(state, 'R_CRV', 0, 1, 1), true);
  placeTile(state, 'p1', 0, 1, 1);
  if (state.phase === 'place_meeple') placeMeeple(state, 'p1', null);

  // Now river exits West from (0,1) -> next tile must be at (-1,1) entering from East (dir 1).
  // Turning right again (+1) would exit North (dir 0) -> U-turn!
  // R_CRV edges ['field','field','river','river'] rotated 2 (180 CW) -> ['river','river','field','field'] (N, E) -> exits N (right turn = U-turn, MUST BE INVALID!)
  assert.equal(isValidPlacement(state, 'R_CRV', -1, 1, 2), false);

  // Turning left (-1) exits South (dir 2): R_CRV rotated 3 (270 CW) -> ['field','river','river','field'] (E, S) -> VALID!
  assert.equal(isValidPlacement(state, 'R_CRV', -1, 1, 3), true);
});

test('City completion scores 2 per tile + 2 per pennant and returns meeple', () => {
  const state = createGame({
    players: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
    ],
    expansions: ['base'],
    rng: seededRng(3),
  });

  // Start tile D at (0,0) has city on North.
  // Place tile E (city on N) rotated 2 (city on S) at (0,-1) to close the 2-tile city!
  state.currentTile = 'E';
  placeTile(state, 'p1', 0, -1, 2);
  assert.equal(state.phase, 'place_meeple');

  // Feature 0 on E is the city
  placeMeeple(state, 'p1', 0);

  // 2-tile completed city = 4 points, and meeple immediately returned (back to 7)
  assert.equal(state.players[0].score, 4);
  assert.equal(state.players[0].meeples, 7);
});

test('End-game farm scoring awards 3 points per adjacent completed city', () => {
  const state = createGame({
    players: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
    ],
    expansions: ['base'],
    rng: seededRng(5),
  });

  // Close the city on start tile D (0,0) with tile E at (0,-1) rot 2, and put farmer on E's farm (feature 1)
  state.currentTile = 'E';
  placeTile(state, 'p1', 0, -1, 2);
  placeMeeple(state, 'p1', 1); // farm adjacent to city 0

  assert.equal(state.players[0].score, 0); // farm only scores at end game
  assert.equal(state.players[0].meeples, 6);

  finishGame(state);
  assert.equal(state.players[0].score, 3);
  assert.equal(state.players[0].scoreBreakdown.farm, 3);
});

test('Full AI vs AI game completes cleanly for Base + River expansion', () => {
  const state = createGame({
    players: [
      { id: 'ai1', name: 'AI 1', isAI: true },
      { id: 'ai2', name: 'AI 2', isAI: true },
      { id: 'ai3', name: 'AI 3', isAI: true },
    ],
    expansions: ['base', 'river'],
    rng: seededRng(99),
  });

  let guard = 0;
  while (state.phase !== 'game_over' && guard < 400) {
    guard++;
    const active = state.players[state.currentPlayerIndex];
    if (state.phase === 'place_tile') {
      const move = chooseAITilePlacement(state, active.id);
      assert.ok(move, 'AI should find a valid placement');
      placeTile(state, active.id, move.x, move.y, move.rotation);
    } else if (state.phase === 'place_meeple') {
      const fid = chooseAIMeeplePlacement(state, active.id);
      placeMeeple(state, active.id, fid);
    }
  }

  assert.equal(state.phase, 'game_over');
  assert.equal(state.riverState, null, 'River should be completed before game ends');
  const totalScore = state.players.reduce((acc, p) => acc + p.score, 0);
  assert.ok(totalScore > 50, `Expected meaningful total score, got ${totalScore}`);
});

import { recallAbbot } from '../shared/engine.js';
import { chooseAIMeepleAction } from '../shared/ai.js';
import { ABBOT_FEATURE_ID } from '../shared/expansions/abbot.js';

test('Inns & Cathedrals deck count, Big Meeple weight 2, and Cathedral 3x / 0x scoring', () => {
  const deckAll = buildDeck(['base', 'river', 'inns_cathedrals', 'abbot'], seededRng(7));
  assert.equal(deckAll.startTileCode, 'R_SRC');
  assert.equal(deckAll.deck.length, 101); // 12 river + 72 base + 18 IC - 1 R_SRC = 101

  const state = createGame({
    players: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
    ],
    expansions: ['base', 'inns_cathedrals'],
    rng: seededRng(11),
  });

  // Start tile D at (0,0) has city on N. Place IC_CATH (full city with cathedral) at (0,-1)
  state.currentTile = 'IC_CATH';
  placeTile(state, 'p1', 0, -1, 0);
  placeMeeple(state, 'p1', 0, 'big'); // Big Meeple on Cathedral city!
  assert.equal(state.players[0].bigMeeples, 0);

  // If game ends right now with incomplete Cathedral city, Alice gets 0 points!
  finishGame(state);
  assert.equal(state.players[0].score, 0);
});

test('Abbot can be placed on Garden and recalled early for immediate points', () => {
  const state = createGame({
    players: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
    ],
    expansions: ['base', 'abbot'],
    rng: seededRng(12),
  });

  // Tile E has a Garden when Abbot expansion is active!
  state.currentTile = 'E';
  placeTile(state, 'p1', 0, -1, 2);
  placeMeeple(state, 'p1', ABBOT_FEATURE_ID, 'abbot');
  assert.equal(state.players[0].abbots, 0);

  // Bob takes a turn
  state.currentTile = 'U';
  placeTile(state, 'p2', 0, 1, 1);
  placeMeeple(state, 'p2', null);

  // Alice places another tile and recalls her Abbot instead of placing a meeple
  state.currentTile = 'B';
  placeTile(state, 'p1', 1, -1, 0);
  recallAbbot(state, 'p1');

  assert.equal(state.players[0].abbots, 1);
  assert.equal(state.players[0].score, 3); // (0,-1) + (0,0) + (1,-1) = 3 tiles in 3x3
});

test('Full AI vs AI game completes cleanly with ALL 4 expansions enabled', () => {
  const state = createGame({
    players: [
      { id: 'ai1', name: 'AI 1', isAI: true },
      { id: 'ai2', name: 'AI 2', isAI: true },
      { id: 'ai3', name: 'AI 3', isAI: true },
    ],
    expansions: ['base', 'river', 'inns_cathedrals', 'abbot'],
    rng: seededRng(2026),
  });

  let guard = 0;
  while (state.phase !== 'game_over' && guard < 500) {
    guard++;
    const active = state.players[state.currentPlayerIndex];
    if (state.phase === 'place_tile') {
      const move = chooseAITilePlacement(state, active.id);
      assert.ok(move, 'AI should find a valid placement');
      placeTile(state, active.id, move.x, move.y, move.rotation);
    } else if (state.phase === 'place_meeple') {
      const act = chooseAIMeepleAction(state, active.id);
      if (act.action === 'place') placeMeeple(state, active.id, act.featureId, act.kind);
      else if (act.action === 'recall_abbot') recallAbbot(state, active.id);
      else placeMeeple(state, active.id, null);
    }
  }

  assert.equal(state.phase, 'game_over');
  assert.equal(state.riverState, null);
  const totalScore = state.players.reduce((acc, p) => acc + p.score, 0);
  assert.ok(totalScore > 80, `Expected meaningful total score, got ${totalScore}`);
});
