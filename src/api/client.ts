const SUPERADMIN_TOKEN_KEY = 'hirematrix_superadmin_token';

/** Dev placeholder for org routes. */
const AUTH_HEADERS: HeadersInit = {
  Authorization: 'Bearer dev',
};

/** Get headers for Super Admin API (uses stored token). */
function getSuperAdminHeaders(): HeadersInit {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem(SUPERADMIN_TOKEN_KEY) : null;
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export function getSuperAdminToken(): string | null {
  return typeof localStorage !== 'undefined' ? localStorage.getItem(SUPERADMIN_TOKEN_KEY) : null;
}

export function setSuperAdminToken(token: string): void {
  if (typeof localStorage !== 'undefined') localStorage.setItem(SUPERADMIN_TOKEN_KEY, token);
}

export function clearSuperAdminToken(): void {
  if (typeof localStorage !== 'undefined') localStorage.removeItem(SUPERADMIN_TOKEN_KEY);
}

export async function superAdminApiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: 'include', headers: getSuperAdminHeaders() });
  if (res.status === 401) {
    clearSuperAdminToken();
    throw new Error('Unauthorized');
  }
  if (!res.ok) throw new Error(res.statusText);
  return res.json() as Promise<T>;
}

export async function superAdminApiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...getSuperAdminHeaders() },
    body: JSON.stringify(body),
  });
  if (res.status === 401) {
    clearSuperAdminToken();
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json() as Promise<T>;
}

export async function superAdminApiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: body != null ? { 'Content-Type': 'application/json', ...getSuperAdminHeaders() } : getSuperAdminHeaders(),
    body: body != null ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    clearSuperAdminToken();
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json() as Promise<T>;
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: 'include', headers: AUTH_HEADERS });
  if (!res.ok) throw new Error(res.statusText);
  return res.json() as Promise<T>;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...AUTH_HEADERS },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json() as Promise<T>;
}

export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...AUTH_HEADERS },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json() as Promise<T>;
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'PATCH',
    credentials: 'include',
    headers: body != null ? { 'Content-Type': 'application/json', ...AUTH_HEADERS } : AUTH_HEADERS,
    body: body != null ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json() as Promise<T>;
}

export async function apiDelete(path: string): Promise<void> {
  const res = await fetch(path, { method: 'DELETE', credentials: 'include', headers: AUTH_HEADERS });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
}
