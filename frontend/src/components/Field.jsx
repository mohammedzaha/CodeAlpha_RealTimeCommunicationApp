/** Labelled text input with an optional error message underneath. */
export default function Field({ label, name, error, ...inputProps }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input name={name} aria-invalid={Boolean(error)} {...inputProps} />
      {error && <small className="error">{error}</small>}
    </label>
  );
}