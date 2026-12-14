/** Registration form (FR-1). Server-side validation is authoritative; the confirm check is a convenience. */
import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../api.js';
import { useAuth } from '../auth/context.js';
import Field from '../components/Field.jsx';

export default function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (event) => setForm((f) => ({ ...f, [event.target.name]: event.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    setFieldErrors({});

    if (form.password !== form.confirm) {
      setFieldErrors({ confirm: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    try {
      await register({ name: form.name, email: form.email, password: form.password });
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields);
        if (Object.keys(err.fields).length === 0) setError(err.message);
      } else {
        setError('Something went wrong.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container">
      <h1>Create an account</h1>
      <form className="card" onSubmit={onSubmit}>
        <Field label="Name" name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={update} error={fieldErrors.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" required value={form.email} onChange={update} error={fieldErrors.email} />
        <Field label="Password (8 characters or more)" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={form.password} onChange={update} error={fieldErrors.password} />
        <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={update} error={fieldErrors.confirm} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'Creating...' : 'Create account'}
        </button>
      </form>
      <p className="muted">
        Already registered? <Link to="/login">Sign in</Link>
      </p>
    </main>
  );
}