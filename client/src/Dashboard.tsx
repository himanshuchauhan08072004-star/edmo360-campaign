import { useState, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Megaphone, Rocket, Users, DollarSign, Plus, Sparkles, Activity, ArrowRight } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid } from 'recharts';
import { useLoad, session } from './api';
import { Badge, NAMES, words } from './ui';

const COLORS = ['#4f46e5', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e'];
const STATUSES = ['DRAFT', 'BRIEF_CREATED', 'PLAN_APPROVED', 'ASSETS_PENDING', 'READY_TO_LAUNCH', 'LAUNCHED'];
const usd = (n: number) => `$${n.toLocaleString('en-US')}`;
const ago = (d: string) => { const m = Math.max(0, Math.floor((Date.now() - +new Date(d)) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`; };
const Card = ({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) => <section className={`panel min-w-0 ${className}`}><h2 className="mb-4 font-semibold">{title}</h2>{children}</section>;
const Empty = ({ text }: { text: string }) => <p className="grid h-56 place-items-center text-center text-sm text-slate-500">{text}</p>;

export default function Dashboard() {
  const { data: list, error } = useLoad<any[]>('/campaigns');
  const { data: stats, error: e2 } = useLoad<any>('/dashboard');
  const { data: logs, error: e3 } = useLoad<any[]>('/audit');
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [asc, setAsc] = useState(false);
  if (error || e2 || e3) return <p role="alert" className="panel text-red-700">{error || e2 || e3}</p>;
  if (!list || !stats || !logs) return <div aria-busy="true" className="grid animate-pulse gap-4 sm:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-32 rounded-xl bg-slate-200" />)}</div>;

  const sum = (k: string) => list.reduce((s, c) => s + c[k], 0);
  const count = (s: string) => list.filter(c => c.status === s).length;
  const budget = sum('budget');
  const allocation = Object.entries(stats.allocation as Record<string, number>).map(([k, value]) => ({ name: NAMES[k], value }));
  const allocated = allocation.reduce((s, x) => s + x.value, 0);
  const days = Object.entries(list.reduce((m: Record<string, number>, c) => { const d = c.createdAt.slice(0, 10); m[d] = (m[d] ?? 0) + 1; return m; }, {})).sort().map(([day, campaigns]) => ({ day: day.slice(5), campaigns }));
  const rows = list.filter(c => c.title.toLowerCase().includes(q.toLowerCase()) && (!status || c.status === status)).sort((a, b) => (asc ? 1 : -1) * a.date.localeCompare(b.date));
  const hour = new Date().getHours();
  const kpis = [
    ['Total campaigns', list.length, 'All briefs created', Megaphone, 'bg-indigo-100 text-indigo-700'],
    ['Launched campaigns', count('LAUNCHED'), 'Simulated launches', Rocket, 'bg-emerald-100 text-emerald-700'],
    ['Registration goal', sum('goal').toLocaleString(), 'Target across campaigns', Users, 'bg-sky-100 text-sky-700'],
    ['Total budget', usd(budget), 'Paid budget from briefs', DollarSign, 'bg-violet-100 text-violet-700'],
  ] as const;
  const insights = [
    `${count('READY_TO_LAUNCH')} campaign(s) ready to launch`,
    `${budget ? Math.round(allocated / budget * 100) : 0}% of paid budget allocated to channels`,
    `${stats.estimated.toLocaleString()} estimated registrations against a goal of ${sum('goal').toLocaleString()}`,
    `${stats.pendingAssets} asset(s) awaiting approval`,
  ];

  return <div className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-linear-to-r from-indigo-50 to-white p-6">
      <div><h1 className="text-2xl font-bold">Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, {session()?.user.name}</h1><p className="text-sm text-slate-500">Here's what's happening with your campaigns today.</p></div>
      <div className="flex items-center gap-3"><span className="text-sm text-slate-500">{new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span><Link to="/new" className="flex items-center gap-1 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"><Plus size={16} />New campaign</Link></div>
    </header>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{kpis.map(([label, value, note, Icon, tone]) =>
      <div key={label} className="panel transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-center justify-between"><p className="text-sm text-slate-500">{label}</p><span className={`rounded-lg p-2 ${tone}`}><Icon size={18} /></span></div><p className="mt-2 text-3xl font-bold tabular-nums">{value}</p><p className="text-xs text-slate-500">{note}</p></div>)}
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Campaigns created over time">{days.length < 2 ? <Empty text="A trend appears once campaigns exist on two different days." /> :
        <ResponsiveContainer width="100%" height={224}><AreaChart data={days}><CartesianGrid vertical={false} stroke="#e2e8f0" /><XAxis dataKey="day" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} width={28} /><Tooltip /><Area dataKey="campaigns" stroke="#4f46e5" fill="#e0e7ff" /></AreaChart></ResponsiveContainer>}</Card>
      <Card title="Budget allocation">{!allocation.length ? <Empty text="Approve a campaign plan to see channel budgets." /> : <>
        <ResponsiveContainer width="100%" height={180}><PieChart><Pie data={allocation} dataKey="value" innerRadius={55} outerRadius={85} paddingAngle={2}>{allocation.map((x, i) => <Cell key={x.name} fill={COLORS[i]} />)}</Pie><Tooltip formatter={v => usd(Number(v))} /></PieChart></ResponsiveContainer>
        <ul className="grid grid-cols-2 gap-1 text-xs">{allocation.map((x, i) => <li key={x.name} className="flex items-center gap-2"><i className="size-2 rounded-full" style={{ background: COLORS[i] }} />{x.name}: {usd(x.value)}</li>)}</ul></>}</Card>
    </div>
    <Card title="Campaign pipeline"><div className="grid grid-cols-2 gap-3 md:grid-cols-6">{STATUSES.map(s => <button key={s} onClick={() => setStatus(status === s ? '' : s)} aria-pressed={status === s} className={`cursor-pointer rounded-lg border p-3 text-left ${status === s ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'}`}><p className="text-2xl font-bold">{count(s)}</p><p className="text-xs text-slate-500">{words(s)}</p></button>)}</div></Card>
    <Card title="Recent campaigns">
      <div className="mb-3 flex flex-wrap gap-2"><input aria-label="Search campaigns" placeholder="Search campaigns" className="max-w-xs" value={q} onChange={e => setQ(e.target.value)} /><select aria-label="Filter by status" className="max-w-48" value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{STATUSES.map(s => <option key={s} value={s}>{words(s)}</option>)}</select></div>
      {!rows.length ? <Empty text={list.length ? 'No campaigns match these filters.' : 'No campaigns yet. Use New campaign to start.'} /> :
        <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left text-sm"><thead className="text-xs text-slate-500"><tr><th className="py-2">Campaign</th><th>Program</th><th><button className="cursor-pointer" onClick={() => setAsc(!asc)}>Event date {asc ? '↑' : '↓'}</button></th><th>Budget</th><th>Goal</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{rows.map(c => <tr key={c._id} className="border-t border-slate-100 hover:bg-slate-50"><td className="py-3 pr-4 font-medium">{c.title}</td><td className="pr-4">{c.program}</td><td className="pr-4">{c.date}</td><td className="pr-4">{usd(c.budget)}</td><td className="pr-4">{c.goal}</td><td className="pr-4"><Badge status={c.status} /></td><td><Link className="flex items-center gap-1 text-indigo-700" to={`/campaigns/${c._id}`}>View <ArrowRight size={14} /></Link></td></tr>)}</tbody></table></div>}
    </Card>
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Recent activity" className="lg:col-span-2">{!logs.length ? <Empty text="No activity yet." /> : <ul className="space-y-3">{logs.slice(0, 6).map(l => <li key={l._id} className="flex items-center gap-3 text-sm"><span className="rounded-full bg-indigo-100 p-2 text-indigo-700"><Activity size={14} /></span><div className="min-w-0 flex-1"><p className="truncate">{l.userId?.name}: {words(l.action).toLowerCase()}</p><p className="truncate text-xs text-slate-500">{l.campaignId?.title}</p></div><time className="text-xs text-slate-500">{ago(l.createdAt)}</time></li>)}</ul>}</Card>
      <section className="rounded-xl border border-violet-200 bg-violet-50 p-5"><h2 className="flex items-center gap-2 font-semibold text-violet-900"><Sparkles size={18} />Campaign insights</h2><p className="mb-3 text-xs text-violet-700">Calculated from your data, not AI generated.</p><ul className="space-y-2 text-sm">{insights.map(t => <li key={t} className="rounded-lg bg-white p-3">{t}</li>)}</ul></section>
    </div>
  </div>;
}
