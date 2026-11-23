// A label + the input + a hint or an error message, so we don't repeat this layout for every field.
// The input itself is passed in as "children".
export default function FormField({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">{label}</label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger-text">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>
      )}
    </div>
  );
}