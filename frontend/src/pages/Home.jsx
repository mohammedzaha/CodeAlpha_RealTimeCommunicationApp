/** Landing page after login: create a room (FR-3) or join one by code (FR-4). */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, ApiError } from '../api.js';
import { useAuth } from '../auth/context.js';
import Field from '../components/Field.jsx';

// Room codes are 12 lowercase letters or digits (see the backend Room model).
const CODE_PATTERN = /([a-z0-9]{12})\/?$/;

export default function Home() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState('');
  const [code, setCode] = useState('');
  const [createError, setCreateError] = useState('');
  const [joinError, setJoinError] = useState('');
  const [creating, setCreating] = useState(false);

  async function onCreate(event) {
    event.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const room = await api.createRoom(roomName.trim());
      navigate(`/room/${room.code}`);
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.summary : 'Something went wrong.');
      setCreating(false);
    }
  }

  function onJoin(event) {
    event.preventDefault();
    // Accepts a bare code as well as a pasted invitation link.
    const match = code.trim().toLowerCase().match(CODE_PATTERN);
    if (!match) {
      setJoinError('Enter a valid 12-character room code or link.');
      return;
    }
    setJoinError('');
    navigate(`/room/${match[1]}`);
  }

  return (
    <main className="container">
      <div className="row">
        <h1>Hello, {user.name}</h1>
        <button className="btn secondary" type="button" onClick={logout}>
          Sign out
        </button>
      </div>

      <form className="card" onSubmit={onCreate}>
        <h2>Create a room</h2>
        <Field label="Room name" name="roomName" required maxLength={100} value={roomName} onChange={(e) => setRoomName(e.target.value)} />
        {createError && <p className="error" role="alert">{createError}</p>}
        <button className="btn" type="submit" disabled={creating}>
          {creating ? 'Creating...' : 'Create room'}
        </button>
      </form>

      <form className="card" onSubmit={onJoin}>
        <h2>Join a room</h2>
        <Field label="Room code or link" name="code" required value={code} onChange={(e) => setCode(e.target.value)} error={joinError} />
        <button className="btn" type="submit">
          Join room
        </button>
      </form>

      <p className="muted">
        Developer tool: <Link to="/spike">call spike</Link>
      </p>
    </main>
  );
}