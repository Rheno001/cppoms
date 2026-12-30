export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? 'https://cppoms.onrender.com'
).replace(/\/+$/, '');

/**
 * Fetch wrapper that prefixes relative paths with `API_BASE_URL`.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const headers = new Headers(init.headers);

  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      `API request failed (${response.status} ${response.statusText})${text ? `: ${text}` : ''}`,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
