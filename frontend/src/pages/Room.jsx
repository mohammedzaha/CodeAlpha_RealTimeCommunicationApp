/**
 * Room entry page.
 *
 * Verifies that the room exists and is active before anything else (FR-4) and
 * shows the shareable link (FR-3).
 * TODO(FR-5 to FR-12): the call itself (video, chat, whiteboard) arrives in the
 * next steps, built from the call spike.
 */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, ApiError } from '../api.js';

export default function Room() {
  const { code } = useParams();
  const [state, setState] = useState({ status: 'loading' }); // loading | ready | notfound | error
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    api
      .getRoom(code)
      .then((room) => {
        if (!cancelled) setState({ status: 'ready', room });
      })
      .catch((err) => {
        if (cancelled) return;
        setState({ status: err instanceof ApiError && err.status === 404 ? 'notfound' : 'error' });
      });

    // Ignore the answer if the user navigated to another room meanwhile.
    return () => {
      cancelled = true;
    };
  }, [code]);

  async function copyLink(link) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false); // clipboard unavailable: the link stays visible to copy by hand
    }
  }

  if (state.status === 'loading') return <p className="container muted">Loading room...</p>;

  if (state.status === 'notfound') {
    return (
      <main className="container">
        <h1>Room not found</h1>
        <p className="muted">Check the code and try again.</p>
        <Link to="/">Back to home</Link>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className="container">
        <h1>Could not load the room</h1>
        <p className="muted">The server did not answer. Try again in a moment.</p>
        <Link to="/">Back to home</Link>
      </main>
    );
  }

  const { room } = state;

  if (room.status === 'ended') {
    return (
      <main className="container">
        <h1>This room has ended</h1>
        <p className="muted">{room.name} is no longer active.</p>
        <Link to="/">Back to home</Link>
      </main>
    );
  }

  const link = `${window.location.origin}/room/${room.code}`;

  return (
    <main className="container">
      <h1>{room.name}</h1>
      <div className="card">
        <p className="muted">Share this link to invite people:</p>
        <p>
          <code>{link}</code>
        </p>
        <button className="btn secondary" type="button" onClick={() => copyLink(link)}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
      <p className="muted">The video call will be added in the next steps.</p>
      <Link to="/">Back to home</Link>
    </main>
  );
}