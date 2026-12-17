import { useId, useState, type FormEvent } from 'react';
import { normalizeZip } from '@ratecall/core';
import { navigate } from '../lib/router.ts';

export function ZipForm({
  initial = '',
  compact = false,
}: {
  initial?: string;
  compact?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const zip = normalizeZip(value);
    if (!zip) {
      setError('Enter a five-digit ZIP code, like 27601.');
      return;
    }
    setError(null);
    navigate({ name: 'zip', zip });
  };

  return (
    <form className={`zip-form${compact ? ' zip-form--compact' : ''}`} onSubmit={submit} noValidate>
      <label htmlFor={`${id}-zip`} className={compact ? 'visually-hidden' : 'zip-form__label'}>
        Your ZIP code
      </label>
      <div className="zip-form__row">
        <input
          id={`${id}-zip`}
          className="zip-form__input"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="ZIP code"
          maxLength={10}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button className="button button--primary" type="submit">
          Find my rate case
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
