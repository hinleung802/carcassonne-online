import crypto from 'node:crypto';
import { chooseAIMeepleAction, chooseAITilePlacement } from '../shared/ai.js';
import {
  PLAYER_COLORS,
  createGame,
  getPublicState,
  placeMeeple,
  placeTile,
  recallAbbot,
} from '../shared/engine.js';
import { EXPANSION_LIST } from '../shared/expansions/registry.js';

const AI_NAMES = [
  '領主亞瑟 (AI)',
  '公爵艾蓮 (AI)',
  '騎士羅蘭 (AI)',
  '女爵瑪麗 (AI)',
  '伯爵亨利 (AI)',
];

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.clientRoom = new Map();
  }

  handleConnection(ws) {
    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      try {
        this._handleMessage(ws, msg);
      } catch (err) {
        ws.sendJSON({ type: 'error', message: err.message || '操作失敗' });
      }
    });

    ws.on('close', () => {
      this._handleDisconnect(ws);
    });

    ws.sendJSON({
      type: 'welcome',
      expansions: EXPANSION_LIST.map((e) => ({
        id: e.id,
        name: e.name,
        nameEn: e.nameEn,
        description: e.description,
        required: e.required,
        tileCount: e.tileCount,
      })),
    });
  }

  _handleMessage(ws, msg) {
    switch (msg.type) {
      case 'create_room':
        return this._createRoom(ws, msg);
      case 'join_room':
        return this._joinRoom(ws, msg);
      case 'toggle_expansion':
        return this._toggleExpansion(ws, msg);
      case 'add_ai':
        return this._addAI(ws);
      case 'remove_player':
        return this._removePlayer(ws, msg);
      case 'start_game':
        return this._startGame(ws);
      case 'place_tile':
        return this._onPlaceTile(ws, msg);
      case 'place_meeple':
        return this._onPlaceMeeple(ws, msg);
      case 'recall_abbot':
        return this._onRecallAbbot(ws);
      case 'chat':
        return this._onChat(ws, msg);
      case 'restart_lobby':
        return this._restartLobby(ws);
      // WebRTC video/voice signaling
      case 'rtc_media_state':
        return this._onRtcMediaState(ws, msg);
      case 'rtc_signal':
        return this._onRtcSignal(ws, msg);
      default:
        break;
    }
  }

  _createRoom(ws, { playerName, playerId }) {
    this._handleDisconnect(ws);

    let code = randomRoomCode();
    while (this.rooms.has(code)) code = randomRoomCode();

    const pid = playerId || crypto.randomUUID();
    const name = (playerName || '玩家 1').trim().slice(0, 18) || '玩家 1';

    const room = {
      code,
      hostId: pid,
      expansions: ['base', 'river'],
      players: [
        {
          id: pid,
          name,
          isAI: false,
          connected: true,
          color: PLAYER_COLORS[0].id,
          media: { cam: false, mic: false },
        },
      ],
      sockets: new Map([[pid, ws]]),
      game: null,
      chat: [],
      aiTimer: null,
    };

    this.rooms.set(code, room);
    this.clientRoom.set(ws, { roomCode: code, playerId: pid });

    ws.sendJSON({ type: 'joined', roomCode: code, playerId: pid });
    this._broadcastRoom(room);
  }

  _joinRoom(ws, { roomCode, playerName, playerId }) {
    this._handleDisconnect(ws);

    const code = (roomCode || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) throw new Error(`搵唔到房間 ${code}`);

    if (playerId) {
      const existing = room.players.find((p) => p.id === playerId);
      if (existing) {
        existing.connected = true;
        room.sockets.set(playerId, ws);
        this.clientRoom.set(ws, { roomCode: code, playerId });
        ws.sendJSON({ type: 'joined', roomCode: code, playerId });
        this._broadcastRoom(room);
        return;
      }
    }

    if (room.game) throw new Error('呢間房已經開始咗遊戲');
    if (room.players.length >= 6) throw new Error('房間已滿（最多 6 人）');

    const pid = playerId || crypto.randomUUID();
    const name =
      (playerName || `玩家 ${room.players.length + 1}`).trim().slice(0, 18) ||
      `玩家 ${room.players.length + 1}`;
    const usedColors = new Set(room.players.map((p) => p.color));
    const nextColor =
      PLAYER_COLORS.find((c) => !usedColors.has(c.id))?.id || PLAYER_COLORS[0].id;

    room.players.push({
      id: pid,
      name,
      isAI: false,
      connected: true,
      color: nextColor,
      media: { cam: false, mic: false },
    });
    room.sockets.set(pid, ws);
    this.clientRoom.set(ws, { roomCode: code, playerId: pid });

    ws.sendJSON({ type: 'joined', roomCode: code, playerId: pid });
    this._broadcastRoom(room);
  }

  _getContext(ws) {
    const info = this.clientRoom.get(ws);
    if (!info) throw new Error('你未加入任何房間');
    const room = this.rooms.get(info.roomCode);
    if (!room) throw new Error('房間已不存在');
    return { room, playerId: info.playerId };
  }

  _toggleExpansion(ws, { expansionId, enabled }) {
    const { room, playerId } = this._getContext(ws);
    if (room.hostId !== playerId) throw new Error('只有房主可以更改擴充設定');
    if (room.game) throw new Error('遊戲進行中不可更改擴充');
    if (expansionId === 'base') return;

    const set = new Set(room.expansions);
    if (enabled) set.add(expansionId);
    else set.delete(expansionId);
    room.expansions = Array.from(set);
    this._broadcastRoom(room);
  }

  _addAI(ws) {
    const { room, playerId } = this._getContext(ws);
    if (room.hostId !== playerId) throw new Error('只有房主可以加入 AI');
    if (room.game) throw new Error('遊戲已經開始');
    if (room.players.length >= 6) throw new Error('最多 6 位玩家');

    const usedColors = new Set(room.players.map((p) => p.color));
    const nextColor =
      PLAYER_COLORS.find((c) => !usedColors.has(c.id))?.id || PLAYER_COLORS[0].id;
    const aiCount = room.players.filter((p) => p.isAI).length;

    room.players.push({
      id: `ai-${crypto.randomUUID().slice(0, 8)}`,
      name: AI_NAMES[aiCount % AI_NAMES.length],
      isAI: true,
      connected: true,
      color: nextColor,
      media: { cam: false, mic: false },
    });
    this._broadcastRoom(room);
  }

  _removePlayer(ws, { targetId }) {
    const { room, playerId } = this._getContext(ws);
    if (room.hostId !== playerId) throw new Error('只有房主可以移除玩家');
    if (room.game) throw new Error('遊戲已經開始');
    if (targetId === room.hostId) return;

    room.players = room.players.filter((p) => p.id !== targetId);
    const sock = room.sockets.get(targetId);
    if (sock) {
      sock.sendJSON({ type: 'kicked', message: '房主已將你移出房間' });
      room.sockets.delete(targetId);
      this.clientRoom.delete(sock);
    }
    this._broadcastRoom(room);
  }

  _startGame(ws) {
    const { room, playerId } = this._getContext(ws);
    if (room.hostId !== playerId) throw new Error('只有房主可以開始遊戲');
    if (room.players.length < 2) {
      throw new Error('至少需要 2 位玩家（可先加入 AI 對手）');
    }

    room.game = createGame({
      players: room.players,
      expansions: room.expansions,
    });
    this._broadcastRoom(room);
    this._scheduleAIIfNeeded(room);
  }

  _restartLobby(ws) {
    const { room, playerId } = this._getContext(ws);
    if (room.hostId !== playerId) throw new Error('只有房主可以返回大廳');
    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }
    room.game = null;
    this._broadcastRoom(room);
  }

  _onPlaceTile(ws, { x, y, rotation }) {
    const { room, playerId } = this._getContext(ws);
    if (!room.game) throw new Error('遊戲未開始');
    placeTile(room.game, playerId, x, y, rotation);
    this._broadcastRoom(room);
    this._scheduleAIIfNeeded(room);
  }

  _onPlaceMeeple(ws, { featureId, kind }) {
    const { room, playerId } = this._getContext(ws);
    if (!room.game) throw new Error('遊戲未開始');
    placeMeeple(room.game, playerId, featureId ?? null, kind || 'normal');
    this._broadcastRoom(room);
    this._scheduleAIIfNeeded(room);
  }

  _onRecallAbbot(ws) {
    const { room, playerId } = this._getContext(ws);
    if (!room.game) throw new Error('遊戲未開始');
    recallAbbot(room.game, playerId);
    this._broadcastRoom(room);
    this._scheduleAIIfNeeded(room);
  }

  _onChat(ws, { text }) {
    const { room, playerId } = this._getContext(ws);
    const clean = String(text || '').trim().slice(0, 160);
    if (!clean) return;
    const player = room.players.find((p) => p.id === playerId);
    const msg = {
      id: crypto.randomUUID().slice(0, 8),
      sender: player ? player.name : '訪客',
      color: player ? player.color : 'black',
      text: clean,
      ts: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > 50) room.chat.shift();
    for (const sock of room.sockets.values()) {
      sock.sendJSON({ type: 'chat', message: msg });
    }
  }

  _onRtcMediaState(ws, { cam, mic }) {
    const { room, playerId } = this._getContext(ws);
    const player = room.players.find((p) => p.id === playerId);
    if (player) {
      player.media = { cam: Boolean(cam), mic: Boolean(mic) };
    }
    // Broadcast updated media state to all peers
    for (const [pid, sock] of room.sockets.entries()) {
      sock.sendJSON({
        type: 'rtc_media_state',
        playerId,
        cam: Boolean(cam),
        mic: Boolean(mic),
      });
      if (pid !== playerId && (cam || mic)) {
        sock.sendJSON({
          type: 'rtc_peer_ready',
          peerId: playerId,
        });
      }
    }
    this._broadcastRoom(room);
  }

  _onRtcSignal(ws, { targetId, signal }) {
    const { room, playerId } = this._getContext(ws);
    const targetSock = room.sockets.get(targetId);
    if (!targetSock) return;
    targetSock.sendJSON({
      type: 'rtc_signal',
      fromId: playerId,
      signal,
    });
  }

  _scheduleAIIfNeeded(room) {
    if (!room.game || room.game.phase === 'game_over') return;
    const currentPlayer = room.game.players[room.game.currentPlayerIndex];
    if (!currentPlayer || !currentPlayer.isAI) return;

    if (room.aiTimer) clearTimeout(room.aiTimer);
    room.aiTimer = setTimeout(() => {
      room.aiTimer = null;
      if (!room.game || room.game.phase === 'game_over') return;
      const active = room.game.players[room.game.currentPlayerIndex];
      if (!active || !active.isAI) return;

      try {
        if (room.game.phase === 'place_tile') {
          const move = chooseAITilePlacement(room.game, active.id);
          if (move) {
            placeTile(room.game, active.id, move.x, move.y, move.rotation);
          }
        } else if (room.game.phase === 'place_meeple') {
          const act = chooseAIMeepleAction(room.game, active.id);
          if (act.action === 'place') {
            placeMeeple(room.game, active.id, act.featureId, act.kind);
          } else if (act.action === 'recall_abbot') {
            recallAbbot(room.game, active.id);
          } else {
            placeMeeple(room.game, active.id, null);
          }
        }
        this._broadcastRoom(room);
        this._scheduleAIIfNeeded(room);
      } catch (err) {
        console.error('AI move error:', err);
      }
    }, 650);
  }

  _handleDisconnect(ws) {
    const info = this.clientRoom.get(ws);
    if (!info) return;
    this.clientRoom.delete(ws);

    const room = this.rooms.get(info.roomCode);
    if (!room) return;

    if (room.sockets.get(info.playerId) === ws) {
      room.sockets.delete(info.playerId);
      const p = room.players.find((pl) => pl.id === info.playerId);
      if (p) {
        p.connected = false;
        p.media = { cam: false, mic: false };
      }
      for (const sock of room.sockets.values()) {
        sock.sendJSON({ type: 'rtc_peer_left', peerId: info.playerId });
      }
    }

    const anyConnected = room.players.some((p) => !p.isAI && p.connected);
    if (!anyConnected) {
      setTimeout(() => {
        const stillEmpty = !room.players.some((p) => !p.isAI && p.connected);
        if (stillEmpty) {
          if (room.aiTimer) clearTimeout(room.aiTimer);
          this.rooms.delete(room.code);
        }
      }, 60_000 * 5);
    } else {
      this._broadcastRoom(room);
    }
  }

  _broadcastRoom(room) {
    const payload = {
      type: 'room_state',
      room: {
        code: room.code,
        hostId: room.hostId,
        expansions: room.expansions,
        players: room.players,
        chat: room.chat,
      },
      game: room.game ? getPublicState(room.game) : null,
    };

    for (const sock of room.sockets.values()) {
      sock.sendJSON(payload);
    }
  }
}
