/**
 * In-game WebRTC Mesh Manager for Webcam & Voice Chat.
 * Uses the game's existing WebSocket server for SDP/ICE signaling.
 */

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class MediaManager {
  constructor({ sendSignal, onStreamChange, onError }) {
    this.sendSignal = sendSignal;
    this.onStreamChange = onStreamChange;
    this.onError = onError;

    this.myId = null;
    this.localStream = null;
    this.camEnabled = false;
    this.micEnabled = false;

    this.peers = new Map(); // peerId -> RTCPeerConnection
    this.remoteStreams = new Map(); // peerId -> MediaStream
  }

  setMyId(id) {
    this.myId = id;
  }

  async toggleCam() {
    if (this.camEnabled) {
      this._stopTrackKind('video');
      this.camEnabled = false;
      await this._syncMediaState();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 20 } },
        audio: false,
      });
      this._addLocalTracks(stream);
      this.camEnabled = true;
      await this._syncMediaState();
    } catch (err) {
      this.onError('無法開啟鏡頭（請檢查瀏覽器權限或裝置是否有攝影機）');
    }
  }

  async toggleMic() {
    if (this.micEnabled) {
      this._stopTrackKind('audio');
      this.micEnabled = false;
      await this._syncMediaState();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      this._addLocalTracks(stream);
      this.micEnabled = true;
      await this._syncMediaState();
    } catch (err) {
      this.onError('無法開啟咪高峰（請檢查瀏覽器麥克風權限）');
    }
  }

  _addLocalTracks(newStream) {
    if (!this.localStream) {
      this.localStream = new MediaStream();
    }
    for (const track of newStream.getTracks()) {
      this.localStream.addTrack(track);
      for (const pc of this.peers.values()) {
        pc.addTrack(track, this.localStream);
      }
    }
  }

  _stopTrackKind(kind) {
    if (!this.localStream) return;
    for (const track of this.localStream.getTracks()) {
      if (track.kind === kind) {
        track.stop();
        this.localStream.removeTrack(track);
        for (const pc of this.peers.values()) {
          const sender = pc.getSenders().find((s) => s.track === track);
          if (sender) pc.removeTrack(sender);
        }
      }
    }
    if (this.localStream.getTracks().length === 0) {
      this.localStream = null;
    }
  }

  async _syncMediaState() {
    this.sendSignal({
      type: 'rtc_media_state',
      cam: this.camEnabled,
      mic: this.micEnabled,
    });
    // Renegotiate with all existing peers
    for (const [peerId, pc] of this.peers.entries()) {
      await this._createAndSendOffer(peerId, pc);
    }
    this.onStreamChange();
  }

  /**
   * Ensure WebRTC connections exist with all connected human peers who have active media (or if we do).
   */
  syncPeers(players) {
    if (!this.myId) return;
    const activeHumans = players.filter(
      (p) => !p.isAI && p.connected && p.id !== this.myId
    );
    const activeIds = new Set(activeHumans.map((p) => p.id));

    for (const peerId of Array.from(this.peers.keys())) {
      if (!activeIds.has(peerId)) {
        this.removePeer(peerId);
      }
    }

    for (const peer of activeHumans) {
      const peerHasMedia = peer.media && (peer.media.cam || peer.media.mic);
      const iHaveMedia = this.camEnabled || this.micEnabled;
      if ((peerHasMedia || iHaveMedia) && !this.peers.has(peer.id)) {
        // Deterministic initiator avoids offer glare
        const isInitiator = this.myId < peer.id;
        this._ensurePeerConnection(peer.id, isInitiator);
      }
    }
  }

  async handlePeerReady(peerId) {
    if (!this.myId || peerId === this.myId) return;
    const isInitiator = this.myId < peerId;
    const pc = this._ensurePeerConnection(peerId, isInitiator);
    if (isInitiator) {
      await this._createAndSendOffer(peerId, pc);
    }
  }

  async handleSignal(fromId, signal) {
    const pc = this._ensurePeerConnection(fromId, false);
    if (signal.sdp) {
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      if (signal.sdp.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendSignal({
          type: 'rtc_signal',
          targetId: fromId,
          signal: { sdp: pc.localDescription },
        });
      }
    } else if (signal.ice) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(signal.ice));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  }

  removePeer(peerId) {
    const pc = this.peers.get(peerId);
    if (pc) {
      pc.close();
      this.peers.delete(peerId);
    }
    if (this.remoteStreams.delete(peerId)) {
      this.onStreamChange();
    }
  }

  _ensurePeerConnection(peerId, initiate) {
    let pc = this.peers.get(peerId);
    if (pc) return pc;

    pc = new RTCPeerConnection(ICE_CONFIG);
    this.peers.set(peerId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sendSignal({
          type: 'rtc_signal',
          targetId: peerId,
          signal: { ice: ev.candidate },
        });
      }
    };

    pc.ontrack = (ev) => {
      let stream = this.remoteStreams.get(peerId);
      if (!stream) {
        stream = new MediaStream();
        this.remoteStreams.set(peerId, stream);
      }
      if (!stream.getTracks().includes(ev.track)) {
        stream.addTrack(ev.track);
      }
      ev.track.onended = () => {
        stream.removeTrack(ev.track);
        this.onStreamChange();
      };
      this.onStreamChange();
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(peerId);
      }
    };

    if (initiate) {
      this._createAndSendOffer(peerId, pc);
    }

    return pc;
  }

  async _createAndSendOffer(peerId, pc) {
    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await pc.setLocalDescription(offer);
      this.sendSignal({
        type: 'rtc_signal',
        targetId: peerId,
        signal: { sdp: pc.localDescription },
      });
    } catch {
      // Ignore concurrent negotiation error
    }
  }
}
