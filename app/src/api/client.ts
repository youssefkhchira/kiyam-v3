import { Platform } from 'react-native';
import { fetch as expoFetch } from 'expo/fetch';
import { API_URL } from '../config';

let token: string | null = null;
let onUnauthorized: () => void = () => {};
export const setToken = (t: string | null) => { token = t; };
export const setOnUnauthorized = (f: () => void) => { onUnauthorized = f; };

export async function request<T>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: any;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body); }
  const fetcher = opts.form && Platform.OS !== 'web' ? expoFetch : fetch;
  const res = await fetcher(API_URL + path, { method: opts.method ?? 'GET', headers, body });
  if (res.status === 401 && token && !path.startsWith('/api/auth')) onUnauthorized();
  if (!res.ok) {
    let msg = res.statusText || `Error ${res.status}`;
    try { const j = await res.json(); msg = j.message || j.error || msg; } catch {}
    throw new Error(msg);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const mediaUrl = (u?: string | null) => (!u ? undefined : u.startsWith('http') ? u : API_URL + u);
