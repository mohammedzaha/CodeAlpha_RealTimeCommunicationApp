/** Fallback for unknown URLs. */
import { Link } from 'react-router';

export default function NotFound() {
  return (
    <main className="container">
      <h1>Page not found</h1>
      <Link to="/">Back to home</Link>
    </main>
  );
}