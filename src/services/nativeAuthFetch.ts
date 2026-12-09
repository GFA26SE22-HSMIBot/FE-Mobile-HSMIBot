interface Dependencies {
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
  refresh: () => Promise<string>;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
}

/** Native token transport: no browser cookies, one retry, and no refresh-token reuse for late 401 responses. */
export async function nativeAuthFetch(path: string, init: RequestInit = {}, dependencies: Dependencies): Promise<Response> {
  const base = new URL(dependencies.baseUrl);
  const url = new URL(path, `${dependencies.baseUrl.replace(/\/$/, '')}/`);
  if (url.origin !== base.origin) throw new Error('Không gửi token tới địa chỉ ngoài Backend.');
  const checkAbort = () => {
    if (init.signal?.aborted) { const error = new Error('Request aborted'); error.name = 'AbortError'; throw error; }
  };
  const headers = new Headers(init.headers);
  headers.delete('Origin'); headers.delete('Cookie');
  headers.set('X-Client-Type', 'mobile');
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (isFormData) {
    headers.delete('Content-Type');
  } else if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = await dependencies.getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`); else headers.delete('Authorization');
  checkAbort();
  const send = () => dependencies.fetch(url.toString(), { ...init, credentials: 'omit', headers });
  let response = await send();
  if (response.status === 401) {
    checkAbort();
    const current = await dependencies.getAccessToken();
    const fresh = current && current !== token ? current : await dependencies.refresh();
    checkAbort(); headers.set('Authorization', `Bearer ${fresh}`);
    response = await send();
  }
  return response;
}
