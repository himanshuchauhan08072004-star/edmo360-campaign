import { useState, FormEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, NavLink, Link, useNavigate } from 'react-router-dom';
import { GraduationCap, LayoutList, PlusCircle, History, LogOut, Menu } from 'lucide-react';
import { api, session, useLoad } from './api';
import CampaignPage from './Campaign';
import { words } from './ui';
import Dashboard from './Dashboard';
import './index.css';

function Login() {
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try { sessionStorage.setItem('s', JSON.stringify(await api('/auth/login', 'POST', Object.fromEntries(new FormData(e.currentTarget))))); location.href = '/'; }
    catch (x: any) { setError(x.message); }
  }
  return <div className="grid min-h-screen place-items-center bg-slate-900 p-4"><form onSubmit={submit} className="panel w-full max-w-sm space-y-3 p-8!">
    <GraduationCap className="text-indigo-600" size={36} />
    <h1 className="text-xl font-semibold">EDMO 360</h1><p className="text-sm text-slate-500">Intelligent Campaign Management for Connected University</p>
    <input name="email" type="email" placeholder="Email" aria-label="Email" required /><input name="password" type="password" placeholder="Password" aria-label="Password" required />
    <p role="alert" className="text-sm text-red-700">{error}</p><button className="btn w-full">Sign in</button>
  </form></div>;
}

const select = (name: string, options: string[]) => <select name={name}>{options.map(o => <option key={o}>{o}</option>)}</select>;
const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="block space-y-1 text-sm font-medium"><span>{label} *</span>{children}</label>;

function Brief() {
  const go = useNavigate(); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const f: any = Object.fromEntries(new FormData(e.currentTarget));
    try { const c = await api('/campaigns', 'POST', { ...f, goal: +f.goal, budget: +f.budget }); go(`/campaigns/${c._id}`); }
    catch (x: any) { setError(x.message); setBusy(false); }
  }
  return <form onSubmit={submit} className="panel grid gap-4 sm:grid-cols-2">
    <h1 className="text-2xl font-semibold sm:col-span-2">New event brief</h1>
    <Field label="Event type">{select('eventType', ['Webinar', 'Open House', 'Information Session', 'Virtual Workshop', 'Campus Event'])}</Field>
    <Field label="Program">{select('program', ['Online MBA', 'Computer Science', 'Business Analytics', 'Data Science', 'Engineering'])}</Field>
    <Field label="Event title"><input name="title" minLength={3} maxLength={100} required /></Field>
    <Field label="Target audience">{select('audience', ['High School Students', 'Undergraduate Students', 'Working Professionals', 'Graduate Applicants', 'International Students'])}</Field>
    <Field label="Event date"><input name="date" type="date" required /></Field>
    <Field label="Event time"><input name="time" type="time" required /></Field>
    <Field label="Registration goal"><input name="goal" type="number" min={1} step={1} required /></Field>
    <Field label="Paid budget (USD)"><input name="budget" type="number" min={1} required /></Field>
    <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>
    <button className="btn justify-self-start" disabled={busy}>Create campaign</button>
  </form>;
}

function Audit() {
  const { data, error } = useLoad<any[]>('/audit');
  if (!data) return <p>{error || 'Loading audit log…'}</p>;
  return <div className="panel overflow-x-auto"><h1 className="mb-3 text-2xl font-semibold">Audit log</h1><table className="w-full text-left text-sm">
    <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Campaign</th><th>Detail</th></tr></thead>
    <tbody>{data.map(l => <tr key={l._id} className="border-t border-slate-100"><td className="py-2 pr-3">{new Date(l.createdAt).toLocaleString()}</td><td>{l.userId?.name}</td><td className="pr-3">{words(l.action)}</td><td className="pr-3">{l.campaignId?.title}</td><td>{l.description}</td></tr>)}</tbody>
  </table></div>;
}

function Shell() {
  const s = session(); const [open, setOpen] = useState(false);
  if (!s) return <Navigate to="/login" />;
  const out = () => { sessionStorage.clear(); location.href = '/login'; };
  const marketer = s.user.role === 'MARKETING';
  const groups = [['Main', [['/', 'Overview', LayoutList], ['/new', 'Campaign planner', PlusCircle]]], ['Management', [['/audit', 'Audit logs', History]]]] as const;
  return <div className="min-h-screen lg:flex">
    <div className="flex items-center justify-between bg-[#101828] p-4 text-white lg:hidden"><b>EDMO 360</b><button aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen(!open)}><Menu /></button></div>
    {open && <div className="fixed inset-0 z-10 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
    <aside className={`fixed inset-y-0 left-0 z-20 flex w-64 flex-col overflow-y-auto bg-[#101828] p-4 text-slate-300 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? '' : '-translate-x-full invisible lg:visible'}`}>
      <div className="flex items-center gap-3"><span className="rounded-lg bg-indigo-600 p-2 text-white"><GraduationCap size={20} /></span><div><b className="text-white">EDMO 360</b><p className="text-[11px] text-slate-400">Intelligent Campaign Management</p></div></div>
      <p className="mt-4 rounded-lg border border-white/10 px-3 py-2 text-xs">Connected University</p>
      {marketer && groups.map(([title, items]) => <nav key={title} className="mt-6 space-y-1"><p className="px-3 text-xs uppercase text-slate-500">{title}</p>{items.map(([to, label, Icon]) => <NavLink key={to} to={to} end onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${isActive ? 'bg-indigo-600 text-white' : 'hover:bg-white/10'}`}><Icon size={16} />{label}</NavLink>)}</nav>)}
      <div className="mt-auto border-t border-white/10 pt-4">
        <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-indigo-500 text-sm font-bold text-white">{s.user.name.split(' ').map(w => w[0]).join('')}</span><div><p className="text-sm text-white">{s.user.name}</p><p className="text-xs text-slate-400">{marketer ? 'Marketing user' : 'Admissions advisor'}</p></div></div>
        <button onClick={out} className="mt-3 flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10"><LogOut size={16} />Sign out</button>
      </div>
    </aside>
    <main className="mx-auto w-full min-w-0 max-w-7xl p-4 lg:p-8">
      {!marketer ? <div className="panel"><h1 className="text-xl font-semibold">Access denied</h1><p>The campaign planner is for Marketing users.</p></div>
        : <Routes><Route path="/" element={<Dashboard />} /><Route path="/new" element={<Brief />} /><Route path="/audit" element={<Audit />} /><Route path="/campaigns/:id" element={<CampaignPage />} /><Route path="*" element={<Navigate to="/" />} /></Routes>}
    </main>
  </div>;
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes><Route path="/login" element={<Login />} /><Route path="*" element={<Shell />} /></Routes></BrowserRouter>);
