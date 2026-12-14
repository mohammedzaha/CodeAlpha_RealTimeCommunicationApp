/** Login form (FR-2). Redirection after success is handled by <GuestOnly>. */
import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../api.js';
import { useAuth } from '../auth/context.js';
import Field from '../components/Field.jsx';

export default function Login() {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (event) => setForm((f) => ({ ...f, [event.target.name]: event.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form);
    } catch (err) {
      setError(err instanceof ApiError ? err.summary : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container">
      <h1>Sign in</h1>
      <form className="card" onSubmit={onSubmit}>
        <Field label="Email" name="email" type="email" autoComplete="email" required value={form.email} onChange={update} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required value={form.password} onChange={update} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
      <p className="muted">
        No account yet? <Link to="/register">Create one</Link>
      </p>
    </main>
  );
}