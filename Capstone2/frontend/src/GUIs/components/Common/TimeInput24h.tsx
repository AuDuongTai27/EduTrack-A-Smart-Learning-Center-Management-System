import { useEffect, useState } from 'react';

export interface TimeInput24hProps {
  id?: string;
  value: string; // HH:mm or HH:mm:ss
  onChange: (hhmm: string) => void;
  disabled?: boolean;
  className?: string;
}

function clampTwoDigits(raw: string, max: number, fallback: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 2);
  if (!digits) return fallback;
  const num = Number(digits);
  if (!Number.isFinite(num)) return fallback;
  return String(Math.min(Math.max(num, 0), max)).padStart(2, '0');
}

export function TimeInput24h({
  id,
  value,
  onChange,
  disabled,
  className = '',
}: TimeInput24hProps) {
  const parts = (value || '00:00').split(':');
  const syncedHour = clampTwoDigits(parts[0] ?? '00', 23, '00');
  const syncedMinute = clampTwoDigits(parts[1] ?? '00', 59, '00');

  const [hourText, setHourText] = useState(syncedHour);
  const [minuteText, setMinuteText] = useState(syncedMinute);
  const [hourFocused, setHourFocused] = useState(false);
  const [minuteFocused, setMinuteFocused] = useState(false);

  useEffect(() => {
    if (!hourFocused) setHourText(syncedHour);
  }, [syncedHour, hourFocused]);

  useEffect(() => {
    if (!minuteFocused) setMinuteText(syncedMinute);
  }, [syncedMinute, minuteFocused]);

  const handleHourChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setHourText(digits);
    if (digits.length > 0) {
      const clampedHour = clampTwoDigits(digits, 23, syncedHour);
      const clampedMin = clampTwoDigits(minuteText, 59, syncedMinute);
      onChange(`${clampedHour}:${clampedMin}`);
    }
  };

  const handleMinuteChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setMinuteText(digits);
    if (digits.length > 0) {
      const clampedHour = clampTwoDigits(hourText, 23, syncedHour);
      const clampedMin = clampTwoDigits(digits, 59, syncedMinute);
      onChange(`${clampedHour}:${clampedMin}`);
    }
  };

  const handleHourBlur = () => {
    setHourFocused(false);
    const normalized = clampTwoDigits(hourText, 23, syncedHour);
    setHourText(normalized);
    onChange(`${normalized}:${clampTwoDigits(minuteText, 59, syncedMinute)}`);
  };

  const handleMinuteBlur = () => {
    setMinuteFocused(false);
    const normalized = clampTwoDigits(minuteText, 59, syncedMinute);
    setMinuteText(normalized);
    onChange(`${clampTwoDigits(hourText, 23, syncedHour)}:${normalized}`);
  };

  return (
    <div className={`d-flex align-items-center gap-1 ${className}`.trim()}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        maxLength={2}
        className="form-control text-center px-1"
        aria-label="Hour"
        placeholder="HH"
        value={hourText}
        disabled={disabled}
        onFocus={(e) => {
          setHourFocused(true);
          e.currentTarget.select();
        }}
        onChange={(e) => handleHourChange(e.target.value)}
        onBlur={handleHourBlur}
      />
      <span className="fw-bold text-muted">:</span>
      <input
        id={id ? `${id}-minute` : undefined}
        type="text"
        inputMode="numeric"
        maxLength={2}
        className="form-control text-center px-1"
        aria-label="Minute"
        placeholder="mm"
        value={minuteText}
        disabled={disabled}
        onFocus={(e) => {
          setMinuteFocused(true);
          e.currentTarget.select();
        }}
        onChange={(e) => handleMinuteChange(e.target.value)}
        onBlur={handleMinuteBlur}
      />
    </div>
  );
}

export default TimeInput24h;
