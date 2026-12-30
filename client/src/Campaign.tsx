import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, useLoad } from './api';
import { Badge, Steps, NAMES, words } from './ui';
import { Link } from 'react-router-dom';

export default function CampaignPage() {
  const { id } = useParams();
  const { data, error, reload } = useLoad<any>(`/campaigns/${id}`);
  const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false); const [confirm, setConfirm] = useState(false);
  if (!data) return <p>{error || 'Loading campaign…'}</p>;
  const { campaign: c, recommendations, assets } = data;
  const run = async (path: string, method: string, body?: unknown) => {
    setBusy(true); setMessage('');
    try { await api(`/campaigns/${id}${path}`, method, body); } catch (x: any) { setMessage(x.message); }
    await reload(); setBusy(false);
  };
  const done = c.status === 'LAUNCHED';
  return <div className="space-y-4">
    <nav aria-label="Breadcrumb" className="text-sm text-slate-500"><Link to="/" className="underline">Dashboard</Link> / {c.title}</nav>
    <div><div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold">{c.title}</h1><Badge status={c.status} /></div><p className="text-sm text-slate-600">{c.eventType} for {c.program}, {c.date} at {c.time}. Goal: {c.goal} registrations.</p></div>
    <Steps status={c.status} />
    <p role="alert" className="text-sm text-red-700">{message}</p>
    {done && <div className="panel border-emerald-500! bg-emerald-50!"><h2 className="font-semibold">Your campaign has been successfully launched!</h2><p className="text-sm">Simulated launch, no ad platform was contacted. Live: {c.launch.channels.map((x: string) => NAMES[x]).join(', ')}. {new Date(c.launch.at).toLocaleString()}</p></div>}
    <Plan key={c.updatedAt} c={c} recs={recommendations} busy={busy || done} save={picks => run('/plan', 'PUT', { picks })} />
    {assets.map((a: any) => <Asset key={a._id + JSON.stringify(a.content)} a={a} busy={busy || done} run={(action, content) => run(`/assets/${a.type}/${action}`, 'POST', { content })} />)}
    {!done && assets.length > 0 && (confirm
      ? <div role="alertdialog" className="panel space-x-2"><span>Are you sure you want to launch this campaign? (Simulated)</span><button className="btn" disabled={busy} onClick={() => { setConfirm(false); run('/launch', 'POST', { confirm: true }); }}>Yes, launch</button><button className="ghost" onClick={() => setConfirm(false)}>Cancel</button></div>
      : <button className="btn" disabled={c.status !== 'READY_TO_LAUNCH'} onClick={() => setConfirm(true)}>Launch campaign ({assets.filter((a: any) => a.status === 'APPROVED').length}/{assets.length} approved)</button>)}
  </div>;
}

function Plan({ c, recs, busy, save }: { c: any; recs: any[]; busy: boolean; save: (p: any[]) => void }) {
  const [rows, setRows] = useState(recs);
  const set = (i: number, patch: object) => setRows(rows.map((r, j) => j === i ? { ...r, ...patch } : r));
  const picked = rows.filter(r => r.selected);
  const total = picked.reduce((s, r) => s + +r.budget, 0);
  const regs = picked.reduce((s, r) => s + Math.floor(r.budget / r.cpr), 0);
  return <section className="panel space-y-3"><h2 className="font-semibold">Campaign plan</h2>
    {rows.map((r, i) => <div key={r.channel} className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
      <input type="checkbox" aria-label={`Select ${r.channel}`} checked={r.selected} disabled={busy} onChange={e => set(i, { selected: e.target.checked })} />
      <div className="min-w-48 flex-1"><b>{NAMES[r.channel]}</b><p className="text-xs text-slate-500">{r.reason}</p></div>
      <div className="w-28"><input type="number" min={1} aria-label={`${r.channel} budget`} value={r.budget} disabled={busy} onChange={e => set(i, { budget: e.target.value })} /></div>
      <span className="w-24 text-sm">{Math.floor(r.budget / r.cpr)} est.</span>
    </div>)}
    <progress className="w-full accent-indigo-700" max={c.goal} value={regs} />
    <p className={`text-sm ${total > c.budget ? 'text-red-700' : ''}`}>Selected ${total} of ${c.budget} (${c.budget - total} left). {regs} of {c.goal} registrations.</p>
    <button className="btn" disabled={busy || !picked.length || total > c.budget} onClick={() => save(picked.map(r => ({ channel: r.channel, budget: +r.budget })))}>Approve plan and generate drafts</button>
    <p className="text-xs text-slate-500">Approving again replaces all drafts and their approvals.</p>
  </section>;
}

function Asset({ a, busy, run }: { a: any; busy: boolean; run: (action: string, content?: unknown) => void }) {
  const [draft, setDraft] = useState<any>(null);
  const text = (v: unknown) => typeof v === 'string' ? v : JSON.stringify(v, null, 2);
  const save = () => {
    try { run('edit', Object.fromEntries(Object.entries(draft).map(([k, v]: any) => [k, typeof a.content[k] === 'string' ? v : JSON.parse(v)]))); }
    catch { alert('Fix the list formatting before saving.'); }
  };
  return <section className="panel space-y-2">
    <h2 className="flex items-center justify-between font-semibold"><span>{NAMES[a.type]}</span><Badge status={a.status} /></h2>
    {Object.entries(a.content).map(([k, v]) => <label key={k} className="block text-sm"><span className="text-xs font-medium text-slate-500">{words(k)}{a.type === 'GOOGLE' && ` (${(draft?.[k] ?? text(v)).length}/${k === 'headline' ? 30 : 90})`}</span>
      {draft ? <textarea rows={typeof v === 'string' ? 2 : 6} value={draft[k]} onChange={e => setDraft({ ...draft, [k]: e.target.value })} />
        : <p className="whitespace-pre-wrap break-words">{Array.isArray(v) ? v.map((x: any) => typeof x === 'string' ? x : x.label ?? words(x.name)).join('\n') : text(v)}</p>}
    </label>)}
    <div className="flex gap-2">
      {draft ? <><button className="btn" disabled={busy} onClick={save}>Save</button><button className="ghost" onClick={() => setDraft(null)}>Cancel</button></>
        : <><button className="ghost" disabled={busy} onClick={() => setDraft(Object.fromEntries(Object.entries(a.content).map(([k, v]) => [k, text(v)])))}>Edit</button><button className="ghost" disabled={busy} onClick={() => run('regenerate')}>Regenerate</button><button className="btn" disabled={busy || a.status === 'APPROVED'} onClick={() => run('approve')}>Approve</button></>}
    </div>
  </section>;
}
