import { renderTileSVG } from './renderer.js';
import { MediaManager } from './media.js';

const TILE_SIZE = 96;
const COLOR_HEX = {
  red: '#c0392b',
  blue: '#2471a3',
  green: '#1e8449',
  yellow: '#d4ac0d',
  black: '#2c3e50',
  purple: '#7d3c98',
};
const FEATURE_LABELS = {
  city: '城',
  road: '路',
  monastery: '院',
  garden: '花',
  farm: '農',
};
const FEATURE_NAMES = {
  city: '城堡（騎士）',
  road: '道路（盜賊）',
  monastery: '修道院（修士／修道院長）',
  garden: '花園（只可放修道院長）',
  farm: '農田（農夫）',
};

let myPlayerId = localStorage.getItem('carcassonne_pid') || null;
let myRoomCode = null;
let expansionsCatalog = [];
let roomState = null;
let gameState = null;
let selectedRotation = 0;
let selectedPieceKind = 'normal'; // 'normal' | 'big' | 'abbot'
let soundEnabled = true;
let gameOverModalShown = false;

// Board pan & zoom state
const camera = {
  x: 0,
  y: 0,
  scale: 1,
  initialized: false,
  dragging: false,
  dragStartX: 0,
  dragStartY: 0,
  startCamX: 0,
  startCamY: 0,
};

let ws = null;

// WebRTC Webcam & Voice Manager
const media = new MediaManager({
  sendSignal: (obj) => send(obj),
  onStreamChange: () => {
    updateMediaButtons();
    renderVideoStrips();
  },
  onError: (msg) => showToast(`⚠️ ${msg}`),
});

// Sound synthesis
let audioCtx = null;
function playTone(freq, duration = 0.08, type = 'triangle', gainVal = 0.09) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // ignore
  }
}

// DOM Elements
const screens = {
  home: document.getElementById('screen-home'),
  lobby: document.getElementById('screen-lobby'),
  game: document.getElementById('screen-game'),
};
const inputName = document.getElementById('input-name');
const inputRoomCode = document.getElementById('input-room-code');
const homeError = document.getElementById('home-error');
const lobbyError = document.getElementById('lobby-error');
const boardViewport = document.getElementById('board-viewport');
const boardStage = document.getElementById('board-stage');
const toastEl = document.getElementById('toast');

function showScreen(name) {
  for (const [k, el] of Object.entries(screens)) {
    el.classList.toggle('active', k === name);
  }
}

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
}

function showError(msg) {
  if (screens.home.classList.contains('active')) {
    homeError.textContent = msg;
    homeError.classList.remove('hidden');
  } else if (screens.lobby.classList.contains('active')) {
    lobbyError.textContent = msg;
    lobbyError.classList.remove('hidden');
  } else {
    showToast(`⚠️ ${msg}`);
  }
}

function send(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  } else {
    showError('尚未連線至伺服器，請稍候重試');
  }
}

function connectWS() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${location.host}`);

  ws.addEventListener('open', () => {
    const params = new URLSearchParams(location.search);
    const urlRoom = params.get('room');
    if (urlRoom) {
      inputRoomCode.value = urlRoom.toUpperCase();
    }
    if (myRoomCode && myPlayerId) {
      send({
        type: 'join_room',
        roomCode: myRoomCode,
        playerId: myPlayerId,
        playerName: inputName.value.trim() || '領主',
      });
    }
  });

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    handleServerMessage(msg);
  });

  ws.addEventListener('close', () => {
    setTimeout(connectWS, 2000);
  });
}

function handleServerMessage(msg) {
  if (msg.type === 'welcome') {
    expansionsCatalog = msg.expansions || [];
    if (roomState) renderLobby();
  } else if (msg.type === 'joined') {
    myRoomCode = msg.roomCode;
    myPlayerId = msg.playerId;
    media.setMyId(myPlayerId);
    localStorage.setItem('carcassonne_pid', myPlayerId);
    const url = new URL(location.href);
    url.searchParams.set('room', myRoomCode);
    history.replaceState(null, '', url.toString());
    homeError.classList.add('hidden');
    lobbyError.classList.add('hidden');
  } else if (msg.type === 'room_state') {
    const prevTurn = gameState?.turnNumber;
    const prevPhase = gameState?.phase;
    roomState = msg.room;
    gameState = msg.game;

    media.syncPeers(roomState.players);

    if (!gameState) {
      gameOverModalShown = false;
      camera.initialized = false;
      showScreen('lobby');
      renderLobby();
    } else {
      showScreen('game');
      if (prevTurn !== gameState.turnNumber) {
        selectedRotation = 0;
        selectedPieceKind = 'normal';
        playTone(320, 0.07, 'triangle', 0.08);
      } else if (prevPhase !== gameState.phase && gameState.phase === 'place_meeple') {
        ensureValidSelectedPiece();
        playTone(440, 0.07, 'sine', 0.07);
      }
      renderGame();
      if (!camera.initialized) {
        centerBoard();
        camera.initialized = true;
      }
      if (gameState.phase === 'game_over' && !gameOverModalShown) {
        gameOverModalShown = true;
        playTone(587, 0.25, 'triangle', 0.1);
        renderGameOverModal();
      }
    }
    renderVideoStrips();
  } else if (msg.type === 'rtc_peer_ready') {
    media.handlePeerReady(msg.peerId);
  } else if (msg.type === 'rtc_signal') {
    media.handleSignal(msg.fromId, msg.signal);
  } else if (msg.type === 'rtc_peer_left') {
    media.removePeer(msg.peerId);
    renderVideoStrips();
  } else if (msg.type === 'rtc_media_state') {
    renderVideoStrips();
  } else if (msg.type === 'chat') {
    if (roomState) {
      roomState.chat.push(msg.message);
      renderChat();
    }
  } else if (msg.type === 'kicked') {
    myRoomCode = null;
    roomState = null;
    gameState = null;
    showScreen('home');
    showError(msg.message);
  } else if (msg.type === 'error') {
    showError(msg.message);
  }
}

/* ==================== WEBCAM & VOICE UI ==================== */

function updateMediaButtons() {
  const camButtons = [
    document.getElementById('btn-toggle-cam'),
    document.getElementById('btn-lobby-cam'),
  ];
  const micButtons = [
    document.getElementById('btn-toggle-mic'),
    document.getElementById('btn-lobby-mic'),
  ];

  for (const b of camButtons) {
    if (!b) continue;
    b.classList.toggle('btn-media-on', media.camEnabled);
    b.textContent = media.camEnabled ? '📹 鏡頭開' : '📹 鏡頭';
  }
  for (const b of micButtons) {
    if (!b) continue;
    b.classList.toggle('btn-media-on', media.micEnabled);
    b.textContent = media.micEnabled ? '🎙️ 語音開' : '🎙️ 語音';
  }
}

function renderVideoStrips() {
  if (!roomState) return;
  const lobbyStrip = document.getElementById('lobby-video-strip');
  const gameStrip = document.getElementById('game-video-strip');
  const activeStrip = gameState ? gameStrip : lobbyStrip;
  const inactiveStrip = gameState ? lobbyStrip : gameStrip;

  inactiveStrip.innerHTML = '';
  inactiveStrip.classList.add('hidden');

  const activeMediaPlayers = roomState.players.filter((p) => {
    if (p.isAI) return false;
    if (p.id === myPlayerId) return media.camEnabled || media.micEnabled;
    const hasRemoteStream = media.remoteStreams.has(p.id);
    return (p.media && (p.media.cam || p.media.mic)) || hasRemoteStream;
  });

  if (activeMediaPlayers.length === 0) {
    activeStrip.innerHTML = '';
    activeStrip.classList.add('hidden');
    return;
  }

  activeStrip.classList.remove('hidden');
  activeStrip.innerHTML = '';

  for (const p of activeMediaPlayers) {
    const isSelf = p.id === myPlayerId;
    const tile = document.createElement('div');
    tile.className = 'video-tile' + (isSelf ? ' self' : '');
    tile.style.borderColor = COLOR_HEX[p.color] || '#b69460';

    const stream = isSelf ? media.localStream : media.remoteStreams.get(p.id);
    const hasVideo = stream && stream.getVideoTracks().some((t) => t.readyState === 'live');
    const hasAudio = isSelf
      ? media.micEnabled
      : Boolean(p.media?.mic || (stream && stream.getAudioTracks().length > 0));

    if (hasVideo) {
      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = isSelf;
      video.srcObject = stream;
      tile.appendChild(video);
    } else {
      // Voice-only tile still needs hidden audio element for remote stream
      if (!isSelf && stream && stream.getAudioTracks().length > 0) {
        const audio = document.createElement('audio');
        audio.autoplay = true;
        audio.srcObject = stream;
        tile.appendChild(audio);
      }
      const avatar = document.createElement('div');
      avatar.className = 'video-avatar';
      avatar.style.background = COLOR_HEX[p.color] || '#4b3324';
      avatar.textContent = (p.name || '?')[0].toUpperCase();
      tile.appendChild(avatar);
    }

    const label = document.createElement('div');
    label.className = 'video-label';
    const icons = `${hasVideo ? '📹' : ''}${hasAudio ? '🎙️' : '🔇'}`;
    label.innerHTML = `<span>${escapeHtml(p.name)}${isSelf ? ' (你)' : ''}</span><span>${icons}</span>`;
    tile.appendChild(label);

    activeStrip.appendChild(tile);
  }
}

/* ==================== LOBBY RENDERING ==================== */

function renderLobby() {
  if (!roomState) return;
  const isHost = roomState.hostId === myPlayerId;

  document.getElementById('lobby-room-code').textContent = roomState.code;
  document.getElementById('lobby-player-count').textContent = roomState.players.length;

  const btnAddAI = document.getElementById('btn-add-ai');
  btnAddAI.classList.toggle('hidden', !isHost || roomState.players.length >= 6);

  const list = document.getElementById('lobby-players');
  list.innerHTML = '';
  for (const p of roomState.players) {
    const li = document.createElement('li');
    li.className = 'player-row';
    const isSelf = p.id === myPlayerId;
    const hostTag = p.id === roomState.hostId ? '<span class="tag">房主</span>' : '';
    const aiTag = p.isAI ? '<span class="tag">AI</span>' : '';
    const selfTag = isSelf ? '<span class="tag">你</span>' : '';
    const mediaTag =
      p.media && (p.media.cam || p.media.mic)
        ? `<span class="tag">${p.media.cam ? '📹' : ''}${p.media.mic ? '🎙️' : ''}</span>`
        : '';
    const removeBtn =
      isHost && p.id !== roomState.hostId
        ? `<button class="btn btn-outline btn-sm" data-remove="${p.id}">移除</button>`
        : '';

    li.innerHTML = `
      <div class="player-row-left">
        <span class="color-dot" style="background:${COLOR_HEX[p.color] || '#333'}"></span>
        <strong>${escapeHtml(p.name)}</strong>
        ${hostTag}${aiTag}${selfTag}${mediaTag}
      </div>
      ${removeBtn}
    `;
    list.appendChild(li);
  }

  list.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      send({ type: 'remove_player', targetId: btn.dataset.remove });
    });
  });

  const expContainer = document.getElementById('lobby-expansions');
  expContainer.innerHTML = '';
  const enabledSet = new Set(roomState.expansions);

  for (const exp of expansionsCatalog) {
    const label = document.createElement('label');
    label.className = 'expansion-item';
    const checked = enabledSet.has(exp.id);
    const disabled = exp.required || !isHost;
    const tileBadge = exp.tileCount > 0 ? `<span class="tag">${exp.tileCount} 塊</span>` : `<span class="tag">規則擴充</span>`;
    label.innerHTML = `
      <input type="checkbox" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} data-exp="${exp.id}" />
      <div>
        <div class="expansion-name">${escapeHtml(exp.name)} ${tileBadge}</div>
        <div class="expansion-desc">${escapeHtml(exp.description)}</div>
      </div>
    `;
    expContainer.appendChild(label);
  }

  expContainer.querySelectorAll('input[data-exp]').forEach((cb) => {
    cb.addEventListener('change', () => {
      send({
        type: 'toggle_expansion',
        expansionId: cb.dataset.exp,
        enabled: cb.checked,
      });
    });
  });

  const btnStart = document.getElementById('btn-start-game');
  const hint = document.getElementById('lobby-hint');
  btnStart.classList.toggle('hidden', !isHost);
  btnStart.disabled = roomState.players.length < 2;

  if (isHost) {
    hint.textContent =
      roomState.players.length < 2
        ? '請分享邀請連結俾朋友，或者先按「+ 加入 AI 對手」即刻開波！'
        : '所有領主準備就緒，隨時可以開局！';
  } else {
    hint.textContent = '等待房主設定擴充並開始遊戲…';
  }
}

/* ==================== GAME RENDERING ==================== */

function isMyTurn() {
  if (!gameState || gameState.phase === 'game_over') return false;
  const active = gameState.players[gameState.currentPlayerIndex];
  return active && active.id === myPlayerId;
}

function getMyGamePlayer() {
  if (!gameState) return null;
  return gameState.players.find((p) => p.id === myPlayerId) || null;
}

function ensureValidSelectedPiece() {
  const me = getMyGamePlayer();
  if (!me) return;
  if (selectedPieceKind === 'normal' && me.meeples > 0) return;
  if (selectedPieceKind === 'big' && me.bigMeeples > 0) return;
  if (selectedPieceKind === 'abbot' && me.abbots > 0) return;

  if (me.meeples > 0) selectedPieceKind = 'normal';
  else if (me.bigMeeples > 0) selectedPieceKind = 'big';
  else if (me.abbots > 0) selectedPieceKind = 'abbot';
}

function renderGame() {
  if (!gameState || !roomState) return;
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const myTurn = isMyTurn();

  document.getElementById('game-room-code').textContent = roomState.code;
  document.getElementById('game-tiles-left').textContent = gameState.tilesRemaining;
  document
    .getElementById('game-river-badge')
    .classList.toggle('hidden', !gameState.riverState);

  const banner = document.getElementById('turn-banner');
  banner.classList.toggle('my-turn', myTurn);
  if (gameState.phase === 'game_over') {
    banner.textContent = '👑 戰局結束 · 可檢視最終地圖';
  } else if (myTurn) {
    banner.textContent =
      gameState.phase === 'place_tile'
        ? '輪到你！請放置板塊（按 R 旋轉）'
        : '輪到你！請放置米寶、收回修道院長或跳過';
  } else {
    banner.textContent = `輪到 ${activePlayer?.name || ''} 行動中…`;
  }

  renderBoard();
  renderActionDock(myTurn, activePlayer);
  renderScoreboard();
  renderLog();
  renderChat();
}

function renderBoard() {
  boardStage.innerHTML = '';
  const playersById = Object.fromEntries(gameState.players.map((p) => [p.id, p]));
  const last = gameState.lastPlacedCoord;
  const exps = gameState.expansions || ['base'];

  for (const tile of Object.values(gameState.board)) {
    const el = document.createElement('div');
    el.className = 'board-tile';
    if (last && last.x === tile.x && last.y === tile.y) {
      el.classList.add('last-placed');
    }
    el.style.left = `${tile.x * TILE_SIZE}px`;
    el.style.top = `${tile.y * TILE_SIZE}px`;
    el.innerHTML = renderTileSVG(tile.code, tile.rotation, tile.meeples, playersById, exps);
    boardStage.appendChild(el);
  }

  if (isMyTurn() && gameState.phase === 'place_tile' && gameState.currentTile) {
    const byCoord = new Map();
    for (const p of gameState.validPlacements) {
      const k = `${p.x},${p.y}`;
      if (!byCoord.has(k)) byCoord.set(k, { x: p.x, y: p.y, rotations: [] });
      byCoord.get(k).rotations.push(p.rotation);
    }

    for (const slot of byCoord.values()) {
      const el = document.createElement('div');
      const matchesCurrent = slot.rotations.includes(selectedRotation);
      const previewRotation = matchesCurrent ? selectedRotation : slot.rotations[0];

      el.className = 'placement-slot' + (matchesCurrent ? ' matches-rotation' : '');
      el.style.left = `${slot.x * TILE_SIZE}px`;
      el.style.top = `${slot.y * TILE_SIZE}px`;
      el.title = matchesCurrent ? '點擊放置板塊' : '點擊自動旋轉並放置板塊';

      const ghost = document.createElement('div');
      ghost.className = 'ghost-preview';
      ghost.innerHTML = renderTileSVG(gameState.currentTile, previewRotation, [], {}, exps);
      el.appendChild(ghost);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedRotation = previewRotation;
        send({
          type: 'place_tile',
          x: slot.x,
          y: slot.y,
          rotation: previewRotation,
        });
      });

      boardStage.appendChild(el);
    }
  }

  if (isMyTurn() && gameState.phase === 'place_meeple' && last) {
    ensureValidSelectedPiece();
    for (const opt of gameState.validMeeples) {
      // If user explicitly picked 'abbot', only highlight spots abbot can use
      if (selectedPieceKind === 'abbot' && !opt.allowedKinds.includes('abbot')) {
        continue;
      }
      const chosenKind = opt.allowedKinds.includes(selectedPieceKind)
        ? selectedPieceKind
        : opt.allowedKinds[0];

      const btn = document.createElement('button');
      btn.className = 'meeple-hotspot' + (opt.type === 'garden' ? ' garden-spot' : '');
      btn.style.left = `${last.x * TILE_SIZE + (opt.pos[0] / 100) * TILE_SIZE}px`;
      btn.style.top = `${last.y * TILE_SIZE + (opt.pos[1] / 100) * TILE_SIZE}px`;
      btn.textContent = FEATURE_LABELS[opt.type] || '●';
      const pieceName =
        chosenKind === 'big' ? '大米寶' : chosenKind === 'abbot' ? '修道院長' : '米寶';
      btn.title = `放置${pieceName}於：${FEATURE_NAMES[opt.type] || opt.type}`;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        send({ type: 'place_meeple', featureId: opt.featureId, kind: chosenKind });
      });

      boardStage.appendChild(btn);
    }
  }

  applyCameraTransform();
}

function renderActionDock(myTurn, activePlayer) {
  const dockTile = document.getElementById('dock-tile-mode');
  const dockMeeple = document.getElementById('dock-meeple-mode');
  const dockWait = document.getElementById('dock-wait-mode');
  const exps = gameState.expansions || ['base'];

  dockTile.classList.add('hidden');
  dockMeeple.classList.add('hidden');
  dockWait.classList.add('hidden');

  if (gameState.phase === 'game_over') return;

  if (myTurn && gameState.phase === 'place_tile' && gameState.currentTile) {
    dockTile.classList.remove('hidden');
    document.getElementById('current-tile-preview').innerHTML = renderTileSVG(
      gameState.currentTile,
      selectedRotation,
      [],
      {},
      exps
    );
    document.getElementById('dock-tile-label').textContent = gameState.riverState
      ? '河流板塊（請接住河尾）'
      : '你的板塊';
  } else if (myTurn && gameState.phase === 'place_meeple') {
    dockMeeple.classList.remove('hidden');
    renderPieceSelector();

    const recallBtn = document.getElementById('btn-recall-abbot');
    const recall = gameState.recallableAbbot;
    if (recall) {
      recallBtn.classList.remove('hidden');
      recallBtn.textContent = `⛪ 收回修道院長 (+${recall.currentPoints} 分)`;
    } else {
      recallBtn.classList.add('hidden');
    }
  } else {
    dockWait.classList.remove('hidden');
    document.getElementById('wait-player-label').textContent = `等待 ${activePlayer?.name || ''}…`;
    document.getElementById('wait-tile-preview').innerHTML = gameState.currentTile
      ? renderTileSVG(gameState.currentTile, 0, [], {}, exps)
      : '';
  }
}

function renderPieceSelector() {
  const container = document.getElementById('piece-selector');
  const me = getMyGamePlayer();
  container.innerHTML = '';
  if (!me) return;

  const exps = gameState.expansions || ['base'];
  const pieces = [{ kind: 'normal', label: `米寶 (${me.meeples})`, count: me.meeples }];
  if (exps.includes('inns_cathedrals')) {
    pieces.push({ kind: 'big', label: `👑 大米寶 (${me.bigMeeples})`, count: me.bigMeeples });
  }
  if (exps.includes('abbot')) {
    pieces.push({ kind: 'abbot', label: `⛪ 修道院長 (${me.abbots})`, count: me.abbots });
  }

  if (pieces.length === 1) return;

  ensureValidSelectedPiece();
  for (const p of pieces) {
    const btn = document.createElement('button');
    btn.className = 'piece-btn' + (selectedPieceKind === p.kind ? ' selected' : '');
    btn.textContent = p.label;
    btn.disabled = p.count <= 0;
    btn.addEventListener('click', () => {
      selectedPieceKind = p.kind;
      renderGame();
    });
    container.appendChild(btn);
  }
}

function renderScoreboard() {
  const container = document.getElementById('game-players');
  container.innerHTML = '';
  const exps = gameState.expansions || ['base'];
  const useIC = exps.includes('inns_cathedrals');
  const useAbbot = exps.includes('abbot');

  gameState.players.forEach((p, idx) => {
    const isActive = idx === gameState.currentPlayerIndex && gameState.phase !== 'game_over';
    const card = document.createElement('div');
    card.className = 'score-card' + (isActive ? ' active-turn' : '');

    let pips = '';
    for (let i = 0; i < 7; i++) {
      pips += `<span class="meeple-pip ${i >= p.meeples ? 'spent' : ''}" style="background:${COLOR_HEX[p.color] || '#333'}"></span>`;
    }

    let specials = '';
    if (useIC || useAbbot) {
      specials = '<div class="special-badges">';
      if (useIC) {
        specials += `<span class="special-badge ${p.bigMeeples <= 0 ? 'spent' : ''}">👑 大×2</span>`;
      }
      if (useAbbot) {
        specials += `<span class="special-badge ${p.abbots <= 0 ? 'spent' : ''}">⛪ 院長</span>`;
      }
      specials += '</div>';
    }

    card.innerHTML = `
      <div>
        <div class="score-name-row">
          <span class="color-dot" style="background:${COLOR_HEX[p.color] || '#333'}"></span>
          <span>${escapeHtml(p.name)}</span>
          ${p.id === myPlayerId ? '<span class="tag">你</span>' : ''}
        </div>
        <div class="meeple-pips" title="剩餘普通米寶：${p.meeples}/7">${pips}</div>
        ${specials}
      </div>
      <div class="score-value">${p.score}</div>
    `;
    container.appendChild(card);
  });
}

function renderLog() {
  const el = document.getElementById('game-log');
  el.innerHTML = '';
  for (const item of gameState.log) {
    const row = document.createElement('div');
    row.className = `log-entry ${item.type || ''}`;
    row.textContent = item.text;
    el.appendChild(row);
  }
  el.scrollTop = el.scrollHeight;
}

function renderChat() {
  if (!roomState) return;
  const el = document.getElementById('game-chat');
  el.innerHTML = '';
  for (const m of roomState.chat) {
    const row = document.createElement('div');
    row.innerHTML = `<strong style="color:${COLOR_HEX[m.color] || '#2b1d12'}">${escapeHtml(m.sender)}：</strong>${escapeHtml(m.text)}`;
    el.appendChild(row);
  }
  el.scrollTop = el.scrollHeight;
}

function renderGameOverModal() {
  const modal = document.getElementById('modal-gameover');
  const table = document.getElementById('gameover-rankings');
  const sorted = [...gameState.players].sort((a, b) => b.score - a.score);
  const topScore = sorted[0]?.score ?? 0;

  table.innerHTML = '';
  sorted.forEach((p, idx) => {
    const b = p.scoreBreakdown || { city: 0, road: 0, monastery: 0, farm: 0 };
    const row = document.createElement('div');
    row.className = 'rank-row' + (p.score === topScore ? ' winner' : '');
    row.innerHTML = `
      <div>
        <div class="score-name-row">
          <span>#${idx + 1}</span>
          <span class="color-dot" style="background:${COLOR_HEX[p.color] || '#333'}"></span>
          <strong>${escapeHtml(p.name)}</strong>
        </div>
        <div class="rank-breakdown">城堡 ${b.city} · 道路 ${b.road} · 修道院/花園 ${b.monastery} · 農田 ${b.farm}</div>
      </div>
      <div class="score-value">${p.score} 分</div>
    `;
    table.appendChild(row);
  });

  const isHost = roomState && roomState.hostId === myPlayerId;
  document.getElementById('btn-restart-lobby').classList.toggle('hidden', !isHost);
  modal.classList.remove('hidden');
}

/* ==================== CAMERA PAN & ZOOM ==================== */

function applyCameraTransform() {
  boardStage.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`;
}

function centerBoard() {
  const rect = boardViewport.getBoundingClientRect();
  if (!gameState) return;
  const tiles = Object.values(gameState.board);
  let sumX = 0;
  let sumY = 0;
  for (const t of tiles) {
    sumX += t.x * TILE_SIZE + TILE_SIZE / 2;
    sumY += t.y * TILE_SIZE + TILE_SIZE / 2;
  }
  const cx = tiles.length ? sumX / tiles.length : TILE_SIZE / 2;
  const cy = tiles.length ? sumY / tiles.length : TILE_SIZE / 2;

  camera.x = rect.width / 2 - cx * camera.scale;
  camera.y = rect.height * 0.4 - cy * camera.scale;
  applyCameraTransform();
}

boardViewport.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.placement-slot, .meeple-hotspot, button, .action-dock, .video-strip'))
    return;
  camera.dragging = true;
  camera.dragStartX = e.clientX;
  camera.dragStartY = e.clientY;
  camera.startCamX = camera.x;
  camera.startCamY = camera.y;
  boardViewport.classList.add('dragging');
});

window.addEventListener('pointermove', (e) => {
  if (!camera.dragging) return;
  camera.x = camera.startCamX + (e.clientX - camera.dragStartX);
  camera.y = camera.startCamY + (e.clientY - camera.dragStartY);
  applyCameraTransform();
});

window.addEventListener('pointerup', () => {
  camera.dragging = false;
  boardViewport.classList.remove('dragging');
});

boardViewport.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    zoomAt(factor, e.clientX, e.clientY);
  },
  { passive: false }
);

function zoomAt(factor, clientX, clientY) {
  const rect = boardViewport.getBoundingClientRect();
  const mx = (clientX ?? rect.left + rect.width / 2) - rect.left;
  const my = (clientY ?? rect.top + rect.height / 2) - rect.top;

  const newScale = Math.min(2.2, Math.max(0.35, camera.scale * factor));
  const ratio = newScale / camera.scale;
  camera.x = mx - (mx - camera.x) * ratio;
  camera.y = my - (my - camera.y) * ratio;
  camera.scale = newScale;
  applyCameraTransform();
}

/* ==================== UI EVENTS ==================== */

function rotateTile() {
  if (!isMyTurn() || gameState?.phase !== 'place_tile') return;
  selectedRotation = (selectedRotation + 1) % 4;
  playTone(520, 0.04, 'triangle', 0.05);
  renderGame();
}

document.getElementById('btn-create-room').addEventListener('click', () => {
  const name = inputName.value.trim() || '領主 1';
  localStorage.setItem('carcassonne_name', name);
  send({ type: 'create_room', playerName: name, playerId: myPlayerId });
});

document.getElementById('btn-join-room').addEventListener('click', () => {
  const name = inputName.value.trim() || '領主';
  const code = inputRoomCode.value.trim().toUpperCase();
  if (!code) return showError('請輸入 4 位房間代碼');
  localStorage.setItem('carcassonne_name', name);
  send({ type: 'join_room', roomCode: code, playerName: name, playerId: myPlayerId });
});

document.getElementById('btn-add-ai').addEventListener('click', () => {
  send({ type: 'add_ai' });
});

document.getElementById('btn-start-game').addEventListener('click', () => {
  send({ type: 'start_game' });
});

// Webcam & Voice buttons (both lobby & game)
document.getElementById('btn-toggle-cam').addEventListener('click', () => media.toggleCam());
document.getElementById('btn-lobby-cam').addEventListener('click', () => media.toggleCam());
document.getElementById('btn-toggle-mic').addEventListener('click', () => media.toggleMic());
document.getElementById('btn-lobby-mic').addEventListener('click', () => media.toggleMic());

function copyInviteLink() {
  if (!roomState) return;
  const url = `${location.origin}/?room=${roomState.code}`;
  navigator.clipboard?.writeText(url).then(
    () => showToast(`已複製邀請連結（房號 ${roomState.code}）！`),
    () => showToast(`房號：${roomState.code}`)
  );
}

document.getElementById('btn-copy-link').addEventListener('click', copyInviteLink);
document.getElementById('btn-copy-link-game').addEventListener('click', copyInviteLink);

document.getElementById('btn-rotate').addEventListener('click', rotateTile);
document.getElementById('btn-skip-meeple').addEventListener('click', () => {
  send({ type: 'place_meeple', featureId: null });
});
document.getElementById('btn-recall-abbot').addEventListener('click', () => {
  send({ type: 'recall_abbot' });
});

document.getElementById('btn-zoom-in').addEventListener('click', () => zoomAt(1.2));
document.getElementById('btn-zoom-out').addEventListener('click', () => zoomAt(0.84));
document.getElementById('btn-center').addEventListener('click', centerBoard);

document.getElementById('btn-sound').addEventListener('click', (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? '🔊' : '🔇';
});

document.getElementById('btn-help').addEventListener('click', () => {
  document.getElementById('modal-help').classList.remove('hidden');
});
document.getElementById('btn-close-help').addEventListener('click', () => {
  document.getElementById('modal-help').classList.add('hidden');
});

document.getElementById('btn-close-gameover').addEventListener('click', () => {
  document.getElementById('modal-gameover').classList.add('hidden');
});
document.getElementById('btn-restart-lobby').addEventListener('click', () => {
  document.getElementById('modal-gameover').classList.add('hidden');
  send({ type: 'restart_lobby' });
});

document.getElementById('chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = document.getElementById('chat-input');
  const text = inp.value.trim();
  if (!text) return;
  send({ type: 'chat', text });
  inp.value = '';
});

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  if (e.key === 'r' || e.key === 'R' || e.key === ' ') {
    e.preventDefault();
    rotateTile();
  }
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const savedName = localStorage.getItem('carcassonne_name');
if (savedName) inputName.value = savedName;
connectWS();
