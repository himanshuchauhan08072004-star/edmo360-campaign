export const NAMES: Record<string, string> = { META: 'Meta Ads', LINKEDIN: 'LinkedIn Ads', GOOGLE: 'Google Search', RETARGETING: 'Retargeting', ORGANIC: 'Organic Social', EMAIL: 'Email Marketing', LANDING: 'Landing page', FORM: 'Registration form' };
export const words = (s: string) => { const t = s.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); return t[0].toUpperCase() + t.slice(1); };

export const Badge = ({ status }: { status: string }) => {
  const tone = ['APPROVED', 'LAUNCHED'].includes(status) ? 'bg-emerald-100 text-emerald-800' : status === 'INVALID' ? 'bg-red-100 text-red-800' : status === 'READY_TO_LAUNCH' ? 'bg-indigo-100 text-indigo-800' : 'bg-amber-100 text-amber-800';
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{words(status)}</span>;
};

export const Steps = ({ status }: { status: string }) => {
  const at = ({ BRIEF_CREATED: 1, ASSETS_PENDING: 2, READY_TO_LAUNCH: 3, LAUNCHED: 4 } as Record<string, number>)[status] ?? 0;
  return <ol className="grid grid-cols-4 gap-2 text-xs sm:text-sm">{['Brief', 'Plan', 'Drafts', 'Launch'].map((s, i) =>
    <li key={s} className={`border-t-4 pt-2 ${i < at ? 'border-indigo-600 font-medium' : i === at ? 'border-indigo-300' : 'border-slate-200 text-slate-400'}`}>{s}</li>)}</ol>;
};
