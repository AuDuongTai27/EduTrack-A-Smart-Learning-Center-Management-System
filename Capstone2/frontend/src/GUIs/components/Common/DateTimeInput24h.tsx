import DateInput from './DateInput';
import TimeInput24h from './TimeInput24h';

export interface DateTimeInput24hProps {
  id?: string;
  value: string; // yyyy-MM-ddTHH:mm or ""
  onChange: (isoDateTime: string) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

export function DateTimeInput24h({
  id,
  value,
  onChange,
  disabled,
  required,
  className = '',
}: DateTimeInput24hProps) {
  const datePart = value ? value.slice(0, 10) : '';
  const timePart = value && value.length >= 16 ? value.slice(11, 16) : '23:59';

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) {
      onChange('');
      return;
    }
    onChange(`${nextDate}T${timePart}`);
  };

  const handleTimeChange = (nextTime: string) => {
    if (!datePart) return;
    onChange(`${datePart}T${nextTime}`);
  };

  return (
    <div className="d-flex flex-column flex-sm-row gap-2 align-items-stretch">
      <div className="flex-grow-1">
        <DateInput
          id={id}
          value={datePart}
          onChange={handleDateChange}
          disabled={disabled}
          required={required}
          className={className}
        />
      </div>
      <div style={{ minWidth: 136 }}>
        <TimeInput24h
          id={id ? `${id}-time` : undefined}
          value={timePart}
          onChange={handleTimeChange}
          disabled={disabled || !datePart}
        />
      </div>
    </div>
  );
}

export default DateTimeInput24h;
