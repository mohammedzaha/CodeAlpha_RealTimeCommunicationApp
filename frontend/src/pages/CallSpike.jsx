/**
 * Call spike: validates a WebRTC call between browser tabs.
 *
 * Signaling (offer, answer, ICE candidates) goes through the Socket.IO server;
 * media flows peer-to-peer. State is kept per remote peer (mesh topology), so
 * the same logic extends to MAX_PEERS participants.
 *
 * NOTE: spike code. The call logic will move into reusable modules once rooms
 * and authentication exist.
 * TODO(FR-13): handle failures of the async WebRTC calls and failed connections.
 * TODO(FR-5, FR-6, FR-7): mute and camera toggles, screen sharing.
 */
import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket.js';

// Public STUN only. Peers behind symmetric NATs or strict firewalls need a
// TURN relay, which is out of scope (see "Known limitations" in the requirements).
const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

function RemoteVideo({ stream }) {
  const ref = useRef(null);

  // srcObject cannot be set declaratively in JSX.
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return <video ref={ref} autoPlay playsInline style={{ width: 320, margin: 8 }} />;
}

export default function CallSpike() {
  const localVideo = useRef(null);
  const localStream = useRef(null);

  // Refs rather than state: updating them must not trigger a re-render.
  const peerConnections = useRef(new Map()); // peerId -> RTCPeerConnection
  // ICE candidates received before the remote description is set; applied once it is.
  const pendingCandidates = useRef(new Map()); // peerId -> RTCIceCandidateInit[]

  const [status, setStatus] = useState('Not started');
  const [remotes, setRemotes] = useState({}); // peerId -> MediaStream

  /** Creates the connection to `peerId` and publishes the local tracks on it. */
  function createPeer(peerId) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    localStream.current.getTracks().forEach((t) => pc.addTrack(t, localStream.current));

    pc.onicecandidate = (e) => {
      if (e.candidate) socket.emit('webrtc:ice', { to: peerId, data: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => setRemotes((r) => ({ ...r, [peerId]: e.streams[0] }));
    pc.onconnectionstatechange = () => console.log('peer', peerId, pc.connectionState);

    peerConnections.current.set(peerId, pc);
    return pc;
  }

  /** Closes the connection to `peerId` and drops its stream. */
  function closePeer(peerId) {
    peerConnections.current.get(peerId)?.close();
    peerConnections.current.delete(peerId);
    pendingCandidates.current.delete(peerId);
    setRemotes((r) => {
      const next = { ...r };
      delete next[peerId];
      return next;
    });
  }

  useEffect(() => {
    // Stable reference to the Map for the cleanup function below.
    const connections = peerConnections.current;

    async function flushCandidates(peerId, pc) {
      const queued = pendingCandidates.current.get(peerId) || [];
      pendingCandidates.current.delete(peerId);
      for (const c of queued) await pc.addIceCandidate(c);
    }

    // Answerer side: a newcomer sent an offer.
    async function onOffer({ from, data }) {
      if (!localStream.current) return;
      const pc = peerConnections.current.get(from) || createPeer(from);
      await pc.setRemoteDescription(data);
      await flushCandidates(from, pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc:answer', { to: from, data: { type: answer.type, sdp: answer.sdp } });
    }

    async function onAnswer({ from, data }) {
      const pc = peerConnections.current.get(from);
      if (!pc) return;
      await pc.setRemoteDescription(data);
      await flushCandidates(from, pc);
    }

    async function onIce({ from, data }) {
      const pc = peerConnections.current.get(from);
      if (pc && pc.remoteDescription) {
        await pc.addIceCandidate(data);
      } else {
        const list = pendingCandidates.current.get(from) || [];
        pendingCandidates.current.set(from, [...list, data]);
      }
    }

    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice', onIce);
    socket.on('peer-left', closePeer);

    return () => {
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice', onIce);
      socket.off('peer-left', closePeer);
      connections.forEach((pc) => pc.close());
      socket.disconnect();
    };
  }, []);

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStream.current = stream;
      localVideo.current.srcObject = stream;
      setStatus('Camera on');
    } catch (err) {
      setStatus('Camera error: ' + err.message);
    }
  }

  function joinRoom() {
    if (!localStream.current) return setStatus('Start the camera first');
    if (socket.connected) return;

    socket.connect();
    socket.emit('room:join', 'test-room', async (res) => {
      if (res.error) {
        socket.disconnect();
        return setStatus(res.error);
      }
      setStatus('Joined test-room');

      // The newcomer is always the offerer, which avoids glare (both sides
      // sending an offer at the same time).
      for (const peerId of res.peers) {
        const pc = createPeer(peerId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc:offer', { to: peerId, data: { type: offer.type, sdp: offer.sdp } });
      }
    });
  }

  function leaveRoom() {
    [...peerConnections.current.keys()].forEach(closePeer);
    socket.disconnect();
    setStatus('Left the room');
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Call spike</h1>
      <p>Status: {status}</p>
      <button onClick={startCamera}>Start camera</button>{' '}
      <button onClick={joinRoom}>Join room</button>{' '}
      <button onClick={leaveRoom}>Leave room</button>
      <p>Connected peers: {Object.keys(remotes).length}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap' }}>
        <video ref={localVideo} autoPlay playsInline muted style={{ width: 320, margin: 8 }} />
        {Object.entries(remotes).map(([id, stream]) => (
          <RemoteVideo key={id} stream={stream} />
        ))}
      </div>
    </div>
  );
}