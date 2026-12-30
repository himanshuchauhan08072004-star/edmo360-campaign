import { useEffect, useState } from 'react';
export const session = () => JSON.parse(sessionStorage.getItem('s') ?? 'null') as null | { token: string; user: { name: string; role: string } };
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:4000'}/api${path}`, {
    method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session()?.token}` }, body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/auth/login') { sessionStorage.clear(); location.href = '/login'; }
  if (!r.ok) throw new Error([d.error ?? 'Request failed', ...(d.details ?? [])].join('. '));
  return d;
}
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T>(); const [error, setError] = useState('');
  const reload = () => api<T>(path).then(setData, x => setError(x.message));
  useEffect(() => { reload(); }, [path]);
  return { data, error, reload };
}

