import { useId, useState } from 'react';
import { DataState } from './DataState';
import { normalizeUserSearch } from './userSelectionModel';
import InitialsAvatar from './InitialsAvatar';
import '../../../assets/css/user-selection-picker.css';

export interface UserSelectionOption {
  id: number;
  fullName: string;
  code: string;
  avatarUrl?: string | null;
  secondary?: string | null;
  disabled?: boolean;
  reason?: string | null;
}

interface Props {
  mode: 'single' | 'multiple';
  users: UserSelectionOption[];
  selected: number[];
  onChange: (ids: number[]) => void;
  label: string;
  placeholder: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void | Promise<unknown>;
  disabled?: boolean;
  maxSelected?: number;
  emptyMessage?: string;
}

/** Presentation only. Callers own eligibility, candidate reads and all commands. */
export default function UserSelectionPicker({ mode, users, selected, onChange, label, placeholder, loading, error, onRetry, disabled, maxSelected, emptyMessage = 'No users available.' }: Props) {
  const id = useId();
  const [search, setSearch] = useState('');
  const query = normalizeUserSearch(search);
  const visible = users.filter(user => normalizeUserSearch(`${user.fullName} ${user.code}`).includes(query));
  const choose = (user: UserSelectionOption) => {
    if (disabled || loading || error || user.disabled || (maxSelected && selected.length >= maxSelected && !selected.includes(user.id))) return;
    onChange(mode === 'single' ? [user.id] : selected.includes(user.id) ? selected.filter(value => value !== user.id) : [...selected, user.id]);
  };
  return <div className="user-selection-picker">
    <label className="form-label" htmlFor={`${id}-search`}>{label}</label>
    <input id={`${id}-search`} type="search" className="form-control usp-search" placeholder={placeholder} value={search} disabled={disabled} onChange={event => setSearch(event.target.value)} aria-controls={`${id}-results`} />
    <div id={`${id}-results`} className="usp-results" role="group" aria-label={label} aria-busy={!!loading}>
      {error ? <DataState size="compact" error title="User list unavailable" message={error} onRetry={onRetry} />
        : loading ? <p className="usp-message" role="status">Loading users…</p>
          : !users.length ? <DataState size="compact" variant="empty" title="No users available" message={emptyMessage} />
            : !visible.length ? <DataState size="compact" variant="empty" title="No matching users" message="Try another name or user code." />
              : visible.map(user => {
                const checked = selected.includes(user.id);
                const limited = !!maxSelected && selected.length >= maxSelected && !checked;
                const blocked = !!disabled || !!user.disabled || limited;
                const reason = user.reason || (limited ? `Maximum ${maxSelected} selected.` : undefined);
                return <label key={user.id} className={`usp-row${checked ? ' is-selected' : ''}${blocked ? ' is-disabled' : ''}`}>
                  <input type={mode === 'single' ? 'radio' : 'checkbox'} name={`${id}-selection`} checked={checked} disabled={blocked} aria-label={`Select ${user.fullName}`} aria-describedby={`${id}-${user.id}-details`} onChange={() => choose(user)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); choose(user); } }} />
                  <InitialsAvatar name={user.fullName} />
                  <span className="usp-copy"><strong>{user.fullName}</strong><span id={`${id}-${user.id}-details`}><small>{user.code}{user.secondary && ` · ${user.secondary}`}</small>{reason && <small className="usp-reason">{reason}</small>}</span></span>
                </label>;
              })}
    </div>
    <p className="usp-count" role="status">{selected.length} selected{maxSelected ? ` · maximum ${maxSelected} per batch` : ''}</p>
  </div>;
}
