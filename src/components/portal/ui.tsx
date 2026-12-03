"use client";
import Link from "next/link";
import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Inbox, LoaderCircle, Search, X, type LucideIcon } from "lucide-react";

export { Brand } from "../public/SiteChrome";
export function Button({ children, busy, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return <button {...props} className={`pw-btn ${className}`} disabled={props.disabled || busy}>{busy && <LoaderCircle className="pw-spin" size={16} />}{children}</button>;
}
export function Feedback({ error, children }: { error?: boolean; children?: ReactNode }) {
  if (!children) return null;
  const Icon = error ? AlertCircle : CheckCircle2;
  return <div className={`pw-feedback ${error ? "pw-feedback-error" : ""}`} role={error ? "alert" : "status"}><Icon size={17}/><span>{children}</span></div>;
}
export function DataState({ loading, error, retry }: { loading?: boolean; error?: string; retry?: () => void }) {
  if (error) return <div className="pw-state" role="alert"><AlertCircle/><p>{error}</p>{retry && <Button className="pw-btn-out" onClick={retry}>Try again</Button>}</div>;
  if (loading) return <div className="pw-state" role="status"><LoaderCircle className="pw-spin" size={24}/><p>Loading…</p></div>;
  return null;
}
export function Empty({ title, text, icon: Icon = Inbox }: { title: string; text?: string; icon?: LucideIcon }) {
  return <div className="pw-empty"><span><Icon size={24} strokeWidth={1.5}/></span><h3>{title}</h3>{text && <p>{text}</p>}</div>;
}
export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const focus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => { dialog?.close(); focus?.focus(); };
  }, []);
  return <dialog className="pw-dialog" ref={ref} aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <div className="pw-dialog-header"><h2>{title}</h2><button type="button" className="pw-icon-btn" aria-label="Close dialog" onClick={onClose}><X size={19}/></button></div>
    <div className="pw-dialog-body">{children}</div>
  </dialog>;
}
export function Title({ heading, text, action }: { heading: string; text?: string; action?: ReactNode }) {
  return <div className="pw-page-head"><div><h1>{heading}</h1>{text && <p>{text}</p>}</div>{action}</div>;
}
export function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className="pw-panel"><div className="pw-panel-header"><h2>{title}</h2>{action}</div>{children}</section>;
}
export function Stat({ title, value, icon: Icon, href }: { title: string; value: string | number; icon: LucideIcon; href: string }) {
  return <Link className="pw-stat" href={href}><span className="pw-stat-icon"><Icon size={20} strokeWidth={1.6}/></span><strong>{value}</strong><span>{title}</span><ArrowRight className="pw-stat-arrow" size={17}/></Link>;
}
export function Filter({ text, setText, value, setValue, options, placeholder, label }: { text: string; setText: (text: string) => void; value: string; setValue: (value: string) => void; options: { value: string; label: string }[]; placeholder: string; label: string }) {
  return <div className="pw-filter"><label className="pw-search-input"><Search size={17}/><input aria-label={placeholder} placeholder={placeholder} value={text} onChange={(event) => setText(event.target.value)}/></label><select aria-label={label} value={value} onChange={(event) => setValue(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>;
}
export function Table({ title, columns, rows }: { title: string; columns: string[]; rows: { id: string; cells: ReactNode[] }[] }) {
  return <div className="pw-table-wrap"><table className="pw-table" aria-label={title}><thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.id}>{row.cells.map((cell, index) => <td key={columns[index]}>{cell}</td>)}</tr>)}</tbody></table></div>;
}
