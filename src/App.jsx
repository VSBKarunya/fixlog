import { cloneElement, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardList, Clock, Filter, Hammer, MapPin, Plus, RefreshCw, Search, User, Wrench, X } from 'lucide-react';
import { categories, priorities, statuses } from '../shared/tickets.js';

const date = value => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const shortId = id => id.startsWith('sample-') ? `FX-${2026 + Number(id.slice(7))}` : `FX-${id.slice(-6).toUpperCase()}`;
const styleName = value => value.toLowerCase().replaceAll(' ', '-');
const options = (values) => values.map(value => <option key={value}>{value}</option>);

export function App({ service, demo }) {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const detailRef = useRef(null);
  const newButton = useRef(null);
  const pendingLoad = useRef(false);

  async function load() {
    if (pendingLoad.current) return;
    pendingLoad.current = true;
    setLoading(true); setError('');
    try {
      const records = await service.list();
      setTickets(records);
      setSelected(current => current && records.some(ticket => ticket.id === current) ? current : records[0]?.id ?? null);
    }
    catch (failure) { setError(failure.message); }
    finally { setLoading(false); pendingLoad.current = false; }
  }
  useEffect(() => { void load(); }, []);
  const chosen = tickets.find(ticket => ticket.id === selected);
  const open = tickets.filter(ticket => ticket.status === 'Open').length;
  const inProgress = tickets.filter(ticket => ticket.status === 'In progress').length;
  const urgent = tickets.filter(ticket => ticket.status !== 'Resolved' && ticket.priority === 'Urgent').length;
  const resolved = tickets.filter(ticket => ticket.status === 'Resolved').length;
  const matching = tickets.filter(ticket => {
    const term = search.trim().toLowerCase();
    const statusMatches = filter === 'All' || (filter === 'Urgent' ? ticket.status !== 'Resolved' && ticket.priority === 'Urgent' : ticket.status === filter);
    return statusMatches && (priority === 'All' || ticket.priority === priority)
      && [ticket.title, ticket.location, ticket.reporter, ticket.assignee, ticket.category, shortId(ticket.id)].some(value => value.toLowerCase().includes(term));
  }).sort((a, b) => priorities.indexOf(b.priority) - priorities.indexOf(a.priority) || b.updatedAt.localeCompare(a.updatedAt));
  function showTicket(id) {
    setSelected(id); setNotice('');
    requestAnimationFrame(() => {
      if (window.innerWidth < 900) detailRef.current?.scrollIntoView({ behavior: 'smooth' });
      detailRef.current?.focus({ preventScroll: true });
    });
  }
  function selectFilter(value) { setFilter(value); setPriority('All'); setSearch(''); }
  async function create(body) {
    const saved = await service.create(body);
    setTickets(current => [saved, ...current]);
    selectFilter('All'); showTicket(saved.id); setNotice('Request created.');
  }
  async function update(body) {
    if (!chosen || saving) return;
    setSaving(true);
    try {
      const saved = await service.update(chosen.id, { ...body, version: chosen.version });
      setTickets(current => current.map(ticket => ticket.id === saved.id ? saved : ticket));
      setNotice('Request updated.');
    } finally { setSaving(false); }
  }

  return <>
    <header className="masthead"><div className="shell header-inner">
      <div className="brand"><div className="brand-icon"><Wrench size={23} /></div><div>FixLog <span>Facilities maintenance</span></div></div>
      <div className="header-right">{demo && <span className="demo-label">Demo workspace · local storage</span>}<span className="header-date">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date())}</span></div>
    </div></header>
    <main className="shell">
      <div className="intro"><div><h1>Maintenance requests</h1><p>Track issues, coordinate repairs, and record completed work.</p></div><button ref={newButton} className="button primary" disabled={loading || Boolean(error)} onClick={() => setCreating(true)}><Plus size={19} /> Report issue</button></div>
      <section className="stats" aria-label="Maintenance overview">
        <Metric label="Open requests" count={open} icon={ClipboardList} tone="blue" active={filter === 'Open'} onClick={() => selectFilter('Open')} />
        <Metric label="In progress" count={inProgress} icon={Hammer} tone="gold" active={filter === 'In progress'} onClick={() => selectFilter('In progress')} />
        <Metric label="Urgent active" count={urgent} icon={AlertTriangle} tone="red" active={filter === 'Urgent'} onClick={() => selectFilter('Urgent')} />
        <Metric label="Recent resolved" count={resolved} icon={CheckCircle2} tone="green" active={filter === 'Resolved'} onClick={() => selectFilter('Resolved')} />
      </section>
      <div className="workspace">
        <section className="panel queue" aria-label="Request queue">
          <div className="panel-title"><div><h2>Request queue</h2><span>{matching.length} of {tickets.length} requests</span></div><button className="button secondary compact" disabled={loading || saving} onClick={load}><RefreshCw size={15} /> Refresh</button></div>
          <div className="controls"><div className="search"><Search size={17} /><input type="search" aria-label="Search requests" placeholder="Search title, location or ID" value={search} onChange={event => setSearch(event.target.value)} /></div>
            <label className="filter-select"><Filter size={15} /><select aria-label="Priority filter" value={priority} onChange={event => setPriority(event.target.value)}><option value="All">All priorities</option>{options(priorities)}</select></label></div>
          <nav className="tabs" aria-label="Status filters">{['All', ...statuses, 'Urgent'].map(value => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}</button>)}</nav>
          {loading ? <div className="empty" role="status">Loading requests…</div> : error ? <div className="empty"><p role="alert">{error}</p><button className="button secondary" onClick={load}>Try again</button></div> : matching.length ? <div className="tickets">{matching.map(ticket => <button className={`ticket ${selected === ticket.id ? 'selected' : ''}`} key={ticket.id} onClick={() => showTicket(ticket.id)} aria-pressed={selected === ticket.id}>
            <div className="ticket-heading"><span className="id">{shortId(ticket.id)}</span><span className={`badge priority ${styleName(ticket.priority)}`}>{ticket.priority}</span></div>
            <strong>{ticket.title}</strong><span className="location"><MapPin size={14} />{ticket.location}</span>
            <div className="ticket-footer"><span className={`badge status ${styleName(ticket.status)}`}>{ticket.status}</span><span>{ticket.category}</span><ArrowRight size={15} /></div>
          </button>)}</div> : <div className="empty"><ClipboardList size={27} /><p>No requests match the current filters.</p><button className="button secondary" onClick={() => selectFilter('All')}>Clear filters</button></div>}
        </section>
        <section ref={detailRef} className="panel detail" tabIndex={-1} aria-label="Request details">{chosen ? <Detail key={`${chosen.id}-${chosen.version}`} ticket={chosen} saving={saving} onSave={update} onRefresh={load} /> : <div className="detail-empty"><div className="empty-icon"><ClipboardList size={32} /></div><h2>Select a maintenance request</h2><p>View the issue, update its priority and assignment, and track the repair history.</p></div>}</section>
      </div><p className="notice" role="status">{notice}</p>
    </main>
    {creating && <CreateDialog onSave={create} onClose={() => { setCreating(false); requestAnimationFrame(() => newButton.current?.focus()); }} />}
  </>;
}

function Metric({ label, count, icon: Icon, tone, active, onClick }) {
  return <button className={`metric ${tone}`} aria-pressed={active} aria-label={`Filter ${label.toLowerCase()} (${count})`} onClick={onClick}><div><span>{label}</span><strong>{count}</strong></div><span className="metric-icon"><Icon size={21} /></span></button>;
}

function Detail({ ticket, onSave, saving, onRefresh }) {
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(ticket.status);
  const noteRequired = (status === 'Resolved' && ticket.status !== 'Resolved') || (ticket.status === 'Resolved' && status === 'Open');
  async function submit(event) {
    event.preventDefault(); setError(null);
    try { await onSave(Object.fromEntries(new FormData(event.currentTarget))); } catch (failure) { setError(failure); }
  }
  return <>
    <div className="detail-top"><div className="detail-meta"><span className="id">{shortId(ticket.id)}</span><span className={`badge status ${styleName(ticket.status)}`}>{ticket.status}</span><span className={`badge priority ${styleName(ticket.priority)}`}>{ticket.priority}</span></div><h2>{ticket.title}</h2><div className="info"><span><MapPin size={16} />{ticket.location}</span><span><User size={16} />{ticket.reporter}</span></div><p className="description">{ticket.description}</p><div className="timestamps"><Clock size={14} /> Reported {date(ticket.createdAt)}</div></div>
    <form className="detail-section" onSubmit={submit}><h3>Update request</h3><div className="form-grid">
      <Field label="Status" error={error?.fields?.status}><select name="status" value={status} onChange={event => setStatus(event.target.value)} disabled={saving}>{options(statuses)}</select></Field>
      <Field label="Priority" error={error?.fields?.priority}><select name="priority" defaultValue={ticket.priority} disabled={saving}>{options(priorities)}</select></Field>
      <Field label="Assigned to" full error={error?.fields?.assignee}><input name="assignee" defaultValue={ticket.assignee} placeholder="Team or staff member" maxLength={80} required={status === 'In progress'} disabled={saving} /></Field>
      <Field label={noteRequired ? 'Resolution / reopening note (required)' : 'Progress note'} full error={error?.fields?.note}><textarea name="note" rows={3} placeholder="Add work completed or next steps" required={noteRequired} maxLength={500} disabled={saving} /></Field>
    </div>{error && <div role="alert" className="error">{error.message}{error.status === 409 && <><p>Copy any unsaved note before refreshing. Refresh loads the latest record and resets this draft.</p><button type="button" className="button secondary" onClick={onRefresh}>Refresh request</button></>}</div>}<div className="form-actions"><button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save update'}</button></div></form>
    <div className="detail-section"><h3>Activity history <span>{ticket.history.length}</span></h3><ol className="timeline">{[...ticket.history].reverse().map((event, index) => <li key={`${event.at}-${index}`}><span className="timeline-dot" /><div><strong>{event.text}</strong><time>{date(event.at)}</time>{event.note && <p>{event.note}</p>}</div></li>)}</ol></div>
  </>;
}
function Field({ label, full, error, children }) {
  const id = useId();
  return <div className={full ? 'form-field full' : 'form-field'}><label htmlFor={id}>{label}</label>
    {cloneElement(children, { id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined })}
    {error && <span id={`${id}-error`} className="field-error">{error}</span>}
  </div>;
}

function CreateDialog({ onSave, onClose }) {
  const modal = useRef(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  useEffect(() => { modal.current.showModal(); }, []);
  async function submit(event) {
    event.preventDefault(); if (pending) return;
    setPending(true); setError(null);
    try { await onSave(Object.fromEntries(new FormData(event.currentTarget))); onClose(); }
    catch (failure) { setError(failure); } finally { setPending(false); }
  }
  return <dialog ref={modal} aria-labelledby="create-title" onCancel={event => { event.preventDefault(); if (!pending) onClose(); }}><div className="dialog-heading"><div><h2 id="create-title">Report a maintenance issue</h2><p>Include the location and what needs attention.</p></div><button className="icon" aria-label="Close" disabled={pending} onClick={onClose}><X size={21} /></button></div>
    <form onSubmit={submit}><div className="form-grid">
      <Field label="Issue title" full error={error?.fields?.title}><input autoFocus name="title" placeholder="e.g. Projector not working" required maxLength={100} disabled={pending} /></Field>
      <Field label="Location" error={error?.fields?.location}><input name="location" placeholder="Building, room or lab" required maxLength={100} disabled={pending} /></Field>
      <Field label="Reported by" error={error?.fields?.reporter}><input name="reporter" placeholder="Your name" required maxLength={80} disabled={pending} /></Field>
      <Field label="Category" error={error?.fields?.category}><select name="category" required disabled={pending} defaultValue=""><option value="" disabled>Select category</option>{options(categories)}</select></Field>
      <Field label="Priority" error={error?.fields?.priority}><select name="priority" defaultValue="Normal" disabled={pending}>{options(priorities)}</select></Field>
      <Field label="Description" full error={error?.fields?.description}><textarea name="description" rows={4} required maxLength={1000} placeholder="What happened? Include any useful details." disabled={pending} /></Field>
    </div>{error && <p className="error" role="alert">{error.message}</p>}<div className="form-actions"><button type="button" className="button secondary" onClick={onClose} disabled={pending}>Cancel</button><button className="button primary" disabled={pending}>{pending ? 'Creating…' : 'Create request'}</button></div></form>
  </dialog>;
}
