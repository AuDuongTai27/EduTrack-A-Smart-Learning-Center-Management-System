import { createContext, useContext, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { StateIllustration, StateInlineIcon } from './StateIllustration';
import { classifyDataError, failureContexts, safeFailureMessage, stateCopy, type StateVariant, type FailureContext } from './dataStateModel';
import './data-state.css';

export { dataError } from './dataStateModel';
type StateAction = { label: string; onClick?: () => void | Promise<unknown>; href?: string };
export const StateRecoveryContext = createContext<{ signIn?: StateAction; dashboard?: StateAction }>({});
export type DataStateProps = {
  message?: string; title?: string; description?: string; error?: boolean; variant?: StateVariant;
  size?: 'compact' | 'section' | 'page'; onRetry?: () => void | Promise<unknown>; retrying?: boolean;
  action?: StateAction; secondaryAction?: StateAction;
  context?: FailureContext;
  collapsed?: boolean;
};

/** Presentation only. Callers own loading, data, and recovery. */
export function DataState({ message, title, description, error = false, variant, size = 'section', onRetry,
  retrying = false, action, secondaryAction, context, collapsed = false }: DataStateProps) {
  const kind = variant ?? (error ? classifyDataError(message) : 'empty');
  const recovery = useContext(StateRecoveryContext);
  const copy = stateCopy[kind];
  const isFailure = ['error', 'network', 'unauthorized', 'forbidden', 'unavailable'].includes(kind);
  const contextual = kind === 'error' && context ? failureContexts[context] : undefined;
  const heading = kind !== 'error' && isFailure ? copy.title
    : title ?? contextual?.[0] ?? ((kind === 'empty' || size === 'compact') && message ? safeFailureMessage(message) : undefined) ?? copy.title;
  const detail = description ?? contextual?.[1] ?? (isFailure ? (kind === 'error' && size === 'compact' ? safeFailureMessage(message) : undefined) : message) ?? copy.description;
  const [pending, setPending] = useState(false);
  const [tooltip, setTooltip] = useState<{left: number; top: number} | null>(null);
  const inFlight = useRef(false);
  const busy = pending || retrying;
  const canRetry = kind === 'error' || kind === 'network';
  const primary = action ?? (kind === 'unauthorized' ? recovery.signIn ?? { label: 'Sign In', href: '/' }
    : kind === 'forbidden' ? recovery.dashboard && { ...recovery.dashboard, label: size === 'compact' ? 'Dashboard' : recovery.dashboard.label }
    : canRetry && onRetry ? { label: size === 'compact' ? 'Retry' : 'Try Again', onClick: onRetry } : undefined);
  async function run(callback: () => void | Promise<unknown>) {
    if (inFlight.current || retrying) return;
    inFlight.current = true; setPending(true);
    try { await callback(); } finally { inFlight.current = false; setPending(false); }
  }
  function renderAction(item: StateAction, secondary = false) {
    const className = `et-state-action${secondary ? ' et-state-action-secondary' : ''}`;
    return item.href ? <a className={className} href={item.href}>{item.label}</a>
      : <button className={className} type="button" disabled={busy} onClick={() => { if (item.onClick) void run(item.onClick); }}>
        {busy && !secondary ? 'Please wait…' : item.label}
      </button>;
  }
  if (size === 'compact' && collapsed) return <><div className="et-state-collapsed" data-state={kind} data-state-size="compact"
    tabIndex={0} role="img" aria-label={heading} aria-description="Expand the sidebar for recovery options."
    onMouseEnter={event => {const rect = event.currentTarget.getBoundingClientRect(); setTooltip({left: Math.min(rect.right + 8, window.innerWidth - 228), top: Math.min(rect.top, window.innerHeight - 90)});}}
    onFocus={event => {const rect = event.currentTarget.getBoundingClientRect(); setTooltip({left: Math.min(rect.right + 8, window.innerWidth - 228), top: Math.min(rect.top, window.innerHeight - 90)});}}
    onMouseLeave={() => setTooltip(null)} onBlur={() => setTooltip(null)} onKeyDown={event => {if (event.key === 'Escape') setTooltip(null);}}>
    <StateInlineIcon variant={kind} />
  </div>{tooltip && createPortal(<span className="et-state-tooltip" style={tooltip} role="tooltip">{heading}. Expand the sidebar for recovery options.</span>, document.body)}</>;
  return <div className={`et-state et-state-${size} et-state-${kind}`} data-state={kind} data-state-size={size} title={size === 'compact' ? heading : undefined} aria-busy={busy}>
    {size === 'compact' ? <StateInlineIcon variant={kind} /> : <StateIllustration variant={kind} />}
    <div className="et-state-copy" role="status" aria-live="polite" aria-atomic="true">
      <h2 className="et-state-title">{heading}</h2>
      {(size === 'compact' ? description : kind !== 'empty' || description ? detail : undefined) &&
        <p className="et-state-description">{size === 'compact' ? description : detail}</p>}
    </div>
    {(primary || secondaryAction) && <div className="et-state-actions">{primary && renderAction(primary)}{secondaryAction && renderAction(secondaryAction, true)}</div>}
  </div>;
}
