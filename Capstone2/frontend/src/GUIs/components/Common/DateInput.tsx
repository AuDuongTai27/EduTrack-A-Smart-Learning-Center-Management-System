import { useEffect, useMemo, useRef, useState } from 'react';
import './DateInput.css';

export interface DateInputProps {
  id?: string;
  name?: string;
  value: string; // yyyy-MM-dd or ""
  onChange: (isoDate: string, isBadInput?: boolean) => void;
  onBlur?: () => void;
  min?: string; // yyyy-MM-dd
  max?: string; // yyyy-MM-dd
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function isValidIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (y < 1000 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function splitIso(iso: string): { d: string; m: string; y: string } {
  if (!isValidIsoDate(iso)) return { d: '', m: '', y: '' };
  const [y, m, d] = iso.split('-');
  return { d, m, y };
}

export function DateInput({
  id,
  name,
  value,
  onChange,
  onBlur,
  min,
  max,
  required,
  disabled,
  className = '',
  ...ariaProps
}: DateInputProps) {
  const synced = useMemo(() => splitIso(value), [value]);
  const [dayText, setDayText] = useState(synced.d);
  const [monthText, setMonthText] = useState(synced.m);
  const [yearText, setYearText] = useState(synced.y);
  const [focusedSegment, setFocusedSegment] = useState<'d' | 'm' | 'y' | null>(null);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusedSegment === null) {
      setDayText(synced.d);
      setMonthText(synced.m);
      setYearText(synced.y);
    }
  }, [synced, focusedSegment]);

  const initialCalDate = useMemo(() => {
    if (isValidIsoDate(value)) {
      const [y, m] = value.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    if (min && isValidIsoDate(min)) {
      const [y, m] = min.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [value, min]);

  const [viewYear, setViewYear] = useState(initialCalDate.year);
  const [viewMonth, setViewMonth] = useState(initialCalDate.month);

  useEffect(() => {
    if (open) {
      setViewYear(initialCalDate.year);
      setViewMonth(initialCalDate.month);
    }
  }, [open, initialCalDate]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const emitFromParts = (d: string, m: string, y: string, isBlur: boolean) => {
    if (!d && !m && !y) {
      onChange('', false);
      return;
    }
    if (d && m && y.length === 4) {
      const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      if (isValidIsoDate(iso)) {
        onChange(iso, false);
      } else {
        onChange('', true);
      }
      return;
    }
    if (isBlur) {
      onChange('', true);
    }
  };

  const handleSegmentChange = (part: 'd' | 'm' | 'y', raw: string) => {
    const maxLen = part === 'y' ? 4 : 2;
    const digits = raw.replace(/\D/g, '').slice(0, maxLen);
    const nextD = part === 'd' ? digits : dayText;
    const nextM = part === 'm' ? digits : monthText;
    const nextY = part === 'y' ? digits : yearText;
    if (part === 'd') setDayText(digits);
    if (part === 'm') setMonthText(digits);
    if (part === 'y') setYearText(digits);
    emitFromParts(nextD, nextM, nextY, false);
  };

  const handleSegmentBlur = (part: 'd' | 'm' | 'y') => {
    setFocusedSegment(null);
    const nextD = part === 'd' && dayText.length === 1 ? dayText.padStart(2, '0') : dayText;
    const nextM = part === 'm' && monthText.length === 1 ? monthText.padStart(2, '0') : monthText;
    const nextY = yearText;
    if (part === 'd') setDayText(nextD);
    if (part === 'm') setMonthText(nextM);
    emitFromParts(nextD, nextM, nextY, true);
    onBlur?.();
  };

  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay() + 6) % 7;

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const segInputStyle = {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    padding: 0,
    textAlign: 'center' as const,
    color: 'inherit',
  };

  return (
    <div ref={containerRef} className="position-relative">
      <div className="input-group et-date-input-group">
        <div
          className={`form-control et-date-input-field d-flex align-items-center gap-1 ${className}`.trim()}
          style={{ backgroundColor: disabled ? 'var(--bs-secondary-bg)' : undefined }}
        >
          <input
            id={id}
            name={name}
            type="text"
            inputMode="numeric"
            maxLength={2}
            placeholder="dd"
            aria-label="Day"
            required={required}
            disabled={disabled}
            value={dayText}
            className="et-date-segment"
            style={{ ...segInputStyle, width: '2.1ch' }}
            onFocus={(e) => {
              setFocusedSegment('d');
              e.currentTarget.select();
            }}
            onChange={(e) => handleSegmentChange('d', e.target.value)}
            onBlur={() => handleSegmentBlur('d')}
            {...ariaProps}
          />
          <span className="text-muted user-select-none">/</span>
          <input
            id={id ? `${id}-month` : undefined}
            type="text"
            inputMode="numeric"
            maxLength={2}
            placeholder="mm"
            aria-label="Month"
            disabled={disabled}
            value={monthText}
            className="et-date-segment"
            style={{ ...segInputStyle, width: '2.3ch' }}
            onFocus={(e) => {
              setFocusedSegment('m');
              e.currentTarget.select();
            }}
            onChange={(e) => handleSegmentChange('m', e.target.value)}
            onBlur={() => handleSegmentBlur('m')}
          />
          <span className="text-muted user-select-none">/</span>
          <input
            id={id ? `${id}-year` : undefined}
            type="text"
            inputMode="numeric"
            maxLength={4}
            placeholder="yyyy"
            aria-label="Year"
            disabled={disabled}
            value={yearText}
            className="et-date-segment"
            style={{ ...segInputStyle, width: '4.2ch' }}
            onFocus={(e) => {
              setFocusedSegment('y');
              e.currentTarget.select();
            }}
            onChange={(e) => handleSegmentChange('y', e.target.value)}
            onBlur={() => handleSegmentBlur('y')}
          />
        </div>
        <button
          type="button"
          className="btn btn-outline-secondary"
          disabled={disabled}
          aria-label="Open calendar"
          tabIndex={-1}
          onClick={() => setOpen((v) => !v)}
        >
          <i className="bi bi-calendar3" />
        </button>
      </div>

      {open && !disabled && (
        <div
          className="position-absolute bg-white border rounded-3 shadow p-2 mt-1"
          style={{ zIndex: 1080, width: 264, right: 0 }}
        >
          <div className="d-flex align-items-center justify-content-between mb-2 px-1">
            <button type="button" className="btn btn-sm btn-light px-2 py-0" onClick={prevMonth} aria-label="Previous month">
              <i className="bi bi-chevron-left" />
            </button>
            <span className="fw-semibold small text-dark">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button type="button" className="btn btn-sm btn-light px-2 py-0" onClick={nextMonth} aria-label="Next month">
              <i className="bi bi-chevron-right" />
            </button>
          </div>
          <div className="d-grid text-center text-muted mb-1" style={{ gridTemplateColumns: 'repeat(7, 1fr)', fontSize: '11px' }}>
            <span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span>
          </div>
          <div className="d-grid gap-1" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <span key={`empty-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = `${String(viewYear).padStart(4, '0')}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const outOfBounds = (min && isValidIsoDate(min) && iso < min) || (max && isValidIsoDate(max) && iso > max);
              const isSelected = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={Boolean(outOfBounds)}
                  className={`btn btn-sm p-1 ${isSelected ? 'btn-primary fw-bold' : 'btn-light'}`}
                  style={{ fontSize: '12px', opacity: outOfBounds ? 0.35 : 1 }}
                  onClick={() => {
                    const parts = splitIso(iso);
                    setDayText(parts.d);
                    setMonthText(parts.m);
                    setYearText(parts.y);
                    onChange(iso, false);
                    setOpen(false);
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default DateInput;
