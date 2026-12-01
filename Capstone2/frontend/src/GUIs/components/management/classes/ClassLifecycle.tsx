import { useEffect, useId, useRef, useState } from 'react';
import type { ClassDto } from '../../../../BLL/models/ClassDto';
import { classOperationsApi } from '../../../../api/classOperationsApi';
import ModalSurface from '../../Common/ModalSurface';
import ModalIcon, { type ModalIconName } from '../../Common/ModalIcon';
import { DataState } from '../../Common/DataState';

const actions: Record<string, { label: string; target: string; icon: ModalIconName; description: string; consequence: string }[]> = {
  upcoming: [{ label: 'Activate Class', target: 'active', icon: 'confirm', description: 'Start class operations.', consequence: 'Activate this class to begin its operations?' }],
  active: [
    { label: 'Suspend Class', target: 'inactive', icon: 'warning', description: 'Temporarily pause class operations.', consequence: 'Temporarily suspend this class? Existing academic and financial records will be preserved.' },
    { label: 'Complete Class', target: 'completed', icon: 'award', description: 'End this class and preserve its history.', consequence: 'Complete this class? Existing records will be preserved, and the class cannot be reopened through the normal workflow.' },
  ],
  inactive: [{ label: 'Reactivate Class', target: 'active', icon: 'confirm', description: 'Resume class operations.', consequence: 'Resume operations for this suspended class?' }],
};
export default function ClassLifecycle({
  item,
  activationBlockers = [],
  onSaved,
  onReload,
}: {
  item: ClassDto;
  activationBlockers?: string[];
  onSaved: () => void;
  onReload: () => void;
}) {
  const [selected, setSelected] = useState<(typeof actions)[string][number] | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const menu = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => { if (!menu.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
    };
    // Also covers keyboard activation of tabs and every other modal opener.
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('click', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    const observer = new MutationObserver(() => { if (document.querySelector('.modal.show')) setOpen(false); });
    observer.observe(document.body, {childList: true, subtree: true});
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('click', outside, true); document.removeEventListener('focusin', outside); document.removeEventListener('keydown', escape); observer.disconnect(); };
  }, [open]);
  const submit = async () => {
    if (!selected || pending.current) return;
    pending.current = true; setBusy(true); setError(null);
    try { await classOperationsApi.transition(item.classId, item.status, selected.target); setSelected(null); onSaved(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Status could not be confirmed. Reload the class.'); }
    finally { pending.current = false; setBusy(false); }
  };
  return <>
    {!!actions[item.status]?.length && <div className="cd-lifecycle" ref={menu}>
      <button ref={trigger} type="button" className="btn btn-outline-primary" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(value => !value)} onKeyDown={event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(true); requestAnimationFrame(() => { const items = menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'); (event.key === 'ArrowUp' ? items?.[items.length - 1] : items?.[0])?.focus(); }); } }}>Manage Status <ModalIcon name="chevronDown" /></button>
      {open && <div id={menuId} className="cd-lifecycle-menu" role="menu" aria-label="Manage class status" onKeyDown={event => {
        const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
        const index = items.indexOf(document.activeElement as HTMLButtonElement);
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); items[event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus(); }
        if (event.key === 'Tab') setOpen(false);
      }}>{actions[item.status].map(action => {
        const isActivateLocked = item.status === 'upcoming' && action.target === 'active' && activationBlockers.length > 0;
        return (
          <button
            key={action.label}
            type="button"
            role="menuitem"
            aria-label={action.label}
            disabled={isActivateLocked}
            title={isActivateLocked ? activationBlockers.join(' · ') : undefined}
            style={isActivateLocked ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
            onClick={() => {
              if (isActivateLocked) return;
              setOpen(false);
              trigger.current?.focus();
              setError(null);
              setSelected(action);
            }}
          >
            <ModalIcon name={isActivateLocked ? 'lock' : action.icon} />
            <span>
              <strong>{action.label}</strong>
              <small>{isActivateLocked ? `Requires: ${activationBlockers.join(', ')}` : action.description}</small>
            </span>
          </button>
        );
      })}</div>}
    </div>}
    {selected && <div className="modal show d-block edu-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="class-lifecycle-title"><div className="modal-dialog modal-dialog-centered modal-dialog-scrollable"><ModalSurface className="modal-content">
      <div className="modal-header"><ModalIcon name={selected.icon} /><h2 id="class-lifecycle-title" className="modal-title h5">{selected.label}</h2><button className="btn-close" type="button" aria-label="Close" disabled={busy} onClick={() => setSelected(null)} /></div>
      <div className="modal-body"><strong>{item.className}</strong><p className="mt-3 mb-0">{selected.consequence}</p>
        {error && <><DataState size="compact" error message={error} /><button className="btn btn-outline-secondary" disabled={busy} onClick={() => { setSelected(null); onReload(); }}>Reload Class</button></>}
      </div><div className="modal-footer"><button className="btn btn-outline-secondary" disabled={busy} onClick={() => setSelected(null)}>Cancel</button><button className="btn btn-primary" disabled={busy || !!error} onClick={() => void submit()}>{busy ? 'Confirming…' : selected.label}</button></div>
    </ModalSurface></div></div>}
  </>;
}
