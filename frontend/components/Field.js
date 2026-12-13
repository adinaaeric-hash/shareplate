'use client';

import { passwordStrength } from '@/lib/validate';

// A label, the box itself and, when something is wrong, a message right under it.
export function Field({ id, label, error, hint, required = false, optional = false, className = '', children }) {
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>
        {label}
        {required && <span className="text-coral" aria-hidden="true"> *</span>}
        {optional && <span className="font-normal text-olive/60"> (optional)</span>}
      </label>
      {children}
      {error
        ? <p id={id ? `${id}-error` : undefined} role="alert" className="mt-1.5 text-xs font-semibold text-coral">{error}</p>
        : hint ? <p className="mt-1.5 text-xs text-olive/60">{hint}</p> : null}
    </div>
  );
}

// className and accessibility props for an <input> that may have an error
export function inputProps(id, error, extraClass = '') {
  return {
    id,
    className: `input ${error ? 'input-error' : ''} ${extraClass}`.trim(),
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  };
}

// Four-step bar under a new password.
export function PasswordStrength({ value }) {
  const { score, label } = passwordStrength(value);
  if (!value) return null;
  const colours = ['bg-coral', 'bg-coral', 'bg-mustard', 'bg-moss', 'bg-moss'];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${score >= n ? colours[score] : 'bg-olive/15'}`} />)}
      </div>
      <p className="mt-1 text-xs text-olive/70">Password strength: <span className="font-semibold">{label}</span></p>
    </div>
  );
}

// Moves the cursor to the first box that has an error (ids are `${prefix}-${key}`).
export function focusFirst(errors, prefix) {
  const key = Object.keys(errors).find((k) => errors[k]);
  if (key) document.getElementById(`${prefix}-${key}`)?.focus();
}
