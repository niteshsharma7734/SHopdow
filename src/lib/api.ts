let inMemoryAuthToken: string | null = null;

export function setInMemoryAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function getGuestCartToken(): string {
  const key = 'maison_aurelia_guest_bag';
  try {
    let token = sessionStorage.getItem(key);
    if (!token) {
      token = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      sessionStorage.setItem(key, token);
    }
    return token;
  } catch {
    return 'guest_ephemeral_session';
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Guest-Token', getGuestCartToken());
  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}
