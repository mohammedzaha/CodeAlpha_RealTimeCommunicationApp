/**
 * Tests for the realtime server (authentication, rooms, participants, relay).
 * The server runs on a random port against an in-memory fake of the Laravel API.
 */
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { io as connect } from 'socket.io-client';
import { createRealtimeServer } from '../app.js';
import { LaravelError } from '../laravel.js';

const USERS = {
  'token-ada': { id: 1, name: 'Ada' },
  'token-bob': { id: 2, name: 'Bob' },
  'token-cy': { id: 3, name: 'Cy' },
};

const ROOM = { id: 10, name: 'Demo', code: 'abcdefghij12', status: 'active', owner_id: 1 };
const OTHER_ROOM = { id: 11, name: 'Other', code: 'zyxwvutsrqpo', status: 'active', owner_id: 2 };
const ENDED_ROOM = { id: 12, name: 'Old', code: 'endedroom123', status: 'ended', owner_id: 1 };

const sockets = [];
const servers = [];

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.close();
  for (const io of servers.splice(0)) await io.close();
});

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** In-memory stand-in for the Laravel API. */
function fakeLaravel({ unavailable = false } = {}) {
  const rooms = {
    [ROOM.code]: ROOM,
    [OTHER_ROOM.code]: OTHER_ROOM,
    [ENDED_ROOM.code]: ENDED_ROOM,
  };
  return {
    revoked: new Set(),
    async getUser(token) {
      if (unavailable) throw new LaravelError('unavailable', 'down');
      const user = USERS[token];
      if (!user) throw new LaravelError('unauthorized', 'bad token');
      return user;
    },
    async getRoom(token, code) {
      if (this.revoked.has(token)) throw new LaravelError('unauthorized', 'revoked');
      const room = rooms[code];
      if (!room) throw new LaravelError('not_found', 'missing');
      return room;
    },
  };
}

async function start(laravel = fakeLaravel()) {
  const { httpServer, io } = createRealtimeServer({
    laravel,
    frontendUrl: 'http://localhost:5173',
  });
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  servers.push(io);
  return { url: `http://127.0.0.1:${httpServer.address().port}`, laravel };
}

/** Resolves with the first payload of `event`, or rejects after `ms`. */
function waitFor(socket, event, ms = 2000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timed out waiting for "${event}"`)), ms);
    socket.once(event, (...args) => {
      clearTimeout(timer);
      resolve(args.length > 1 ? args : args[0]);
    });
  });
}

/** Creates a client; the caller decides what to wait for. */
function client(url, token) {
  const socket = connect(url, {
    auth: token ? { token } : {},
    reconnection: false,
    transports: ['websocket'],
  });
  sockets.push(socket);
  return socket;
}

/** Creates a client and waits until it is connected. */
async function open(url, token) {
  const socket = client(url, token);
  await waitFor(socket, 'connect');
  return socket;
}

const join = (socket, code) => socket.timeout(2000).emitWithAck('room:join', code);

test('refuses a connection without a token', async () => {
  const { url } = await start();
  const error = await waitFor(client(url, null), 'connect_error');
  assert.equal(error.message, 'unauthorized');
});

test('refuses a connection with an invalid token', async () => {
  const { url } = await start();
  const error = await waitFor(client(url, 'not-a-token'), 'connect_error');
  assert.equal(error.message, 'unauthorized');
});

test('refuses a connection when Laravel is unreachable', async () => {
  const { url } = await start(fakeLaravel({ unavailable: true }));
  const error = await waitFor(client(url, 'token-ada'), 'connect_error');
  assert.equal(error.message, 'auth_unavailable');
});

test('accepts a connection with a valid token', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  assert.equal(ada.connected, true);
});

test('rejects a malformed room code', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  assert.deepEqual(await join(ada, 'abc'), { error: 'Invalid room code' });
});

test('rejects a room that does not exist', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  assert.deepEqual(await join(ada, 'zzzzzzzzzzzz'), { error: 'Room not found' });
});

test('rejects a room that has ended', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  assert.deepEqual(await join(ada, ENDED_ROOM.code), { error: 'Room has ended' });
});

test('returns the participant list and announces newcomers', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  const bob = await open(url, 'token-bob');

  assert.deepEqual(await join(ada, ROOM.code), { peers: [] });

  const announced = waitFor(ada, 'peer-joined');
  const answer = await join(bob, ROOM.code);

  assert.deepEqual(answer.peers, [{ id: ada.id, user: { id: 1, name: 'Ada' } }]);
  assert.deepEqual(await announced, { id: bob.id, user: { id: 2, name: 'Bob' } });
});

test('a socket cannot join two rooms', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');

  await join(ada, ROOM.code);
  assert.deepEqual(await join(ada, OTHER_ROOM.code), { error: 'Already in a room' });
});

test('refuses a fifth participant', async () => {
  const { url } = await start();

  for (let i = 0; i < 4; i += 1) {
    const member = await open(url, 'token-ada');
    assert.ok((await join(member, ROOM.code)).peers);
  }

  const fifth = await open(url, 'token-bob');
  assert.deepEqual(await join(fifth, ROOM.code), { error: 'Room is full' });
});

test('relays signaling and sets the sender on the server', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  const bob = await open(url, 'token-bob');
  await join(ada, ROOM.code);
  await join(bob, ROOM.code);

  const received = waitFor(bob, 'webrtc:offer');
  ada.emit('webrtc:offer', { to: bob.id, from: 'spoofed', data: { sdp: 'x' } });

  assert.deepEqual(await received, { from: ada.id, data: { sdp: 'x' } });
});

test('does not relay signaling across rooms', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  const cy = await open(url, 'token-cy');
  await join(ada, ROOM.code);
  await join(cy, OTHER_ROOM.code);

  let leaked = false;
  cy.on('webrtc:offer', () => {
    leaked = true;
  });
  ada.emit('webrtc:offer', { to: cy.id, data: {} });
  await delay(300);

  assert.equal(leaked, false);
});

test('survives malformed signaling payloads', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  await join(ada, ROOM.code);

  for (const event of ['webrtc:offer', 'webrtc:answer', 'webrtc:ice']) {
    ada.emit(event, null);
    ada.emit(event, 'junk');
    ada.emit(event, { to: 42 });
  }
  await delay(100);

  const bob = await open(url, 'token-bob');
  assert.equal((await join(bob, ROOM.code)).peers.length, 1);
});

test('announces when a participant leaves', async () => {
  const { url } = await start();
  const ada = await open(url, 'token-ada');
  const bob = await open(url, 'token-bob');
  await join(ada, ROOM.code);
  await join(bob, ROOM.code);

  const bobId = bob.id;
  const left = waitFor(ada, 'peer-left');
  bob.disconnect();

  assert.equal(await left, bobId);
});

test('ends the session when the token was revoked before joining', async () => {
  const { url, laravel } = await start();
  const ada = await open(url, 'token-ada');
  laravel.revoked.add('token-ada');

  const closed = waitFor(ada, 'disconnect');
  assert.deepEqual(await join(ada, ROOM.code), { error: 'Session expired' });
  await closed;
});