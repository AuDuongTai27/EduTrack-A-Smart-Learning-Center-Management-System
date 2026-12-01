import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function RowActionMenu({ name, items }: { name: string; items: { label: string; icon: string; danger?: boolean; onSelect: () => void }[] }) {
  const [position, setPosition] = useState<{top: number; left: number} | null>(null);
  const trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const keyboard = useRef(false), id = useId();
  useEffect(() => {
    const close = () => setPosition(null);
    window.addEventListener('account-menu-open', close);
    return () => window.removeEventListener('account-menu-open', close);
  }, []);
  useEffect(() => {
    if (!position) return;
    const outside = (event: Event) => { if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setPosition(null); };
    const close = () => setPosition(null);
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    if (keyboard.current) menu.current?.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
    return () => { document.removeEventListener('pointerdown', outside, true); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [position]);
  const dismiss = () => { setPosition(null); trigger.current?.focus({preventScroll:true}); };
  function open(fromKeyboard: boolean) {
    if (position) { dismiss(); return; }
    window.dispatchEvent(new Event('account-menu-open')); keyboard.current = fromKeyboard;
    const rect = trigger.current!.getBoundingClientRect(), height = items.length * 38 + 14;
    setPosition({left: Math.max(8, Math.min(rect.right - 224, innerWidth - 232)), top: rect.bottom + height + 8 < innerHeight ? rect.bottom + 6 : Math.max(8, rect.top - height - 6)});
  }
  return <><button ref={trigger} type="button" className="account-more-button" title="More Actions" aria-label={`More Actions for ${name}`} aria-haspopup="menu" aria-expanded={!!position} aria-controls={position ? id : undefined}
    onClick={event => {event.stopPropagation();open(event.detail===0);}}
    onKeyDown={event => {if(event.key==='Escape')dismiss();if(event.key==='Tab')setPosition(null);if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(position)menu.current?.querySelector<HTMLButtonElement>('button')?.focus();else open(true);}}}><i className="bi bi-three-dots-vertical" aria-hidden="true" /></button>
    {position && createPortal(<div id={id} ref={menu} role="menu" aria-label={`Actions for ${name}`} className="account-actions-menu" style={position} onClick={event=>event.stopPropagation()}
      onBlur={event=>{if(event.relatedTarget!==trigger.current&&!event.currentTarget.contains(event.relatedTarget))setPosition(null);}}
      onKeyDown={event=>{const buttons=[...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')],index=buttons.indexOf(document.activeElement as HTMLButtonElement);if(event.key==='Escape'||event.key==='Tab'){event.preventDefault();dismiss();}if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus({preventScroll:true});}}}>
      {items.map(item=><button key={item.label} type="button" role="menuitem" className={item.danger?'account-menu-danger':''} onClick={()=>{dismiss();item.onSelect();}}><i className={`bi ${item.icon}`} aria-hidden="true" />{item.label}</button>)}
    </div>,document.body)}</>;
}
