"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { CircleAlert, CircleCheck, RefreshCw, X } from "lucide-react";

export function Feedback({children, error = false}: {children?: ReactNode; error?: boolean}) {
  if (!children) return null;
  const Icon = error ? CircleAlert : CircleCheck;
  return <p className={"ad-feedback" + (error ? " ad-error" : "")} role={error ? "alert" : "status"}><Icon size={17}/> {children}</p>;
}

export function ResourceState({loading, error, retry}: {loading: boolean; error?: string; retry?: () => void}) {
  if (loading) return <p className="ad-state" role="status"><RefreshCw size={16}/> Loading…</p>;
  if (!error) return null;
  return <div className="ad-state"><Feedback error>{error}</Feedback>{retry && <button type="button" className="ad-button ad-secondary" onClick={retry}>Try again</button>}</div>;
}

export function Heading({title, subtitle, action}: {title: string; subtitle?: string; action?: ReactNode}) {
  return <header className="ad-page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</header>;
}

export function Panel({title, children, action}: {title: string; children: ReactNode; action?: ReactNode}) {
  return <section className="ad-panel"><div className="ad-panel-heading"><h2>{title}</h2>{action}</div>{children}</section>;
}

export function Empty({children}: {children: ReactNode}) {
  return <p className="ad-state">{children}</p>;
}

export function Dialog({title, children, onClose, busy = false}: {title: string; children: ReactNode; onClose: () => void; busy?: boolean}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll: true});
    };
  }, []);
  return <dialog className="ad-dialog" ref={ref} aria-label={title} onCancel={event => {event.preventDefault(); if (!busy) onClose();}}>
    <div className="ad-dialog-title"><h2>{title}</h2><button type="button" className="ad-icon" aria-label="Close dialog" disabled={busy} onClick={onClose}><X size={20}/></button></div>
    <div className="ad-dialog-content">{children}</div>
  </dialog>;
}

