import { useEffect } from 'react';

/**
 * Automatically clears an inline notification message after delayMs (default 5000ms),
 * resetting the timer whenever the message changes.
 */
export function useAutoDismiss(
  value: string | null | undefined,
  onClear: () => void,
  delayMs = 5000
) {
  useEffect(() => {
    if (!value) return;
    const timer = window.setTimeout(onClear, delayMs);
    return () => window.clearTimeout(timer);
  }, [value, onClear, delayMs]);
}
