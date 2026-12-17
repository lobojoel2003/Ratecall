import { useEffect, useState } from 'react';

/** The current time, updated every `intervalMs`. */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export type Async<T> =
  { state: 'loading' } | { state: 'ready'; value: T } | { state: 'error'; error: Error };

/** Runs an async loader whenever its key changes. */
export function useAsync<T>(load: () => Promise<T>, key: string): Async<T> {
  const [result, setResult] = useState<{ key: string; value: Async<T> }>({
    key,
    value: { state: 'loading' },
  });
  useEffect(() => {
    let cancelled = false;
    load().then(
      (value) => !cancelled && setResult({ key, value: { state: 'ready', value } }),
      (error: unknown) =>
        !cancelled &&
        setResult({
          key,
          value: {
            state: 'error',
            error: error instanceof Error ? error : new Error(String(error)),
          },
        }),
    );
    return () => {
      cancelled = true;
    };
    // The key stands for the loader's inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return result.key === key ? result.value : { state: 'loading' };
}

/** Saves a string as a file download. */
export function downloadText(filename: string, text: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
