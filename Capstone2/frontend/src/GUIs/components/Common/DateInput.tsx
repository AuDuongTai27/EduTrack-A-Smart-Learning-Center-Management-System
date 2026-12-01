import { useEffect, useMemo, useRef, useState } from 'react';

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

function isoToDisplay(iso: string): string {
  if (!isValidIsoDate(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function parseDisplayToIso(text: string): { iso: string; valid: boolean } {
  const trimmed = text.trim();
  if (!trimmed) return { iso: '', valid: true };
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!match) return { iso: '', valid: false };
  const d = match[1].padStart(2, '0');
  const m = match[2].padStart(2, '0');
  const y = match[3];
  const iso = `${y}-${m}-${d}`;
  return isValidIsoDate(iso) ? { iso, valid: true } : { iso: '', valid: false };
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
  placeholder = 'dd/mm/yyyy',
  ...ariaProps
}: DateInputProps) {
  const [text, setText] = useState<string>(() => isoToDisplay(value));
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setText(isoToDisplay(value));
  }, [value]);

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

  const handleTextChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d/]/g, '').slice(0, 10);
    setText(cleaned);
    if (!cleaned.trim()) {
      onChange('', false);
      return;
    }
    if (cleaned.length === 10) {
      const parsed = parseDisplayToIso(cleaned);
      if (parsed.valid) {
        onChange(parsed.iso, false);
      } else {
        onChange('', true);
      }
    }
  };

  const handleBlur = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      onChange('', false);
      onBlur?.();
      return;
    }
    const parsed = parseDisplayToIso(trimmed);
    if (parsed.valid && parsed.iso) {
      setText(isoToDisplay(parsed.iso));
      onChange(parsed.iso, false);
    } else {
      onChange('', true);
    }
    onBlur?.();
  };

  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay() + 6) % 7; // Mon=0..Sun=6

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

  return (
    <div ref={containerRef} className="position-relative">
      <div className="input-group">
        <input
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          className={`form-control ${className}`.trim()}
          placeholder={placeholder}
          value={text}
          required={required}
          disabled={disabled}
          maxLength={10}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={handleBlur}
          {...ariaProps}
        />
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
                    setText(isoToDisplay(iso));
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
