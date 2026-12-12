'use client';

import { useState } from 'react';
import Icon from '@/components/Icons';

// A password box with an eye button that shows or hides what was typed.
export default function PasswordInput({ id, value, onChange, onBlur, placeholder, autoComplete, required, error, maxLength = 128 }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={visible ? 'text' : 'password'} className={`input pr-11 ${error ? 'input-error' : ''}`} value={value}
             onChange={onChange} onBlur={onBlur} placeholder={placeholder} autoComplete={autoComplete} required={required}
             maxLength={maxLength} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? `${id}-error` : undefined} />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}
              aria-pressed={visible} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-olive/60 hover:text-terracotta focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta/60">
        <Icon name={visible ? 'eyeOff' : 'eye'} className="h-5 w-5" />
      </button>
    </div>
  );
}
