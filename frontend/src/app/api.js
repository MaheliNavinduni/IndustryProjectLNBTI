// The only file that talks to the server.
export class ApiError extends Error {
  constructor(status, { code = 'UNKNOWN', message, details } = {}) {
    super(message ?? 'Something went wrong. Please try again.');
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// The auth provider listens here, so that an ended session is noticed at once.
export const sessionEnded = new EventTarget();

async function request(method, path, body, { signal } = {}) {
  const isForm = body instanceof FormData;
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'same-origin',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(0, { code: 'OFFLINE', message: 'The server could not be reached. Check your connection and try again.' });
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    const error = new ApiError(response.status, result?.error ?? (response.status >= 500
      ? { code: 'SERVER', message: 'The server is not responding. Please try again in a moment.' } : undefined));
    if (response.status === 401 && ['UNAUTHORIZED', 'SESSION_EXPIRED'].includes(error.code)) {
      sessionEnded.dispatchEvent(new Event('ended'));
    }
    throw error;
  }
  return response;
}

const json = async (...args) => (await request(...args)).json();

export const api = {
  /** Returns { data, meta }. The others return only the data. */
  get: (path, options) => json('GET', path, undefined, options),
  post: async (path, body) => (await json('POST', path, body ?? {})).data,
  put: async (path, body) => (await json('PUT', path, body ?? {})).data,
  delete: async (path) => (await json('DELETE', path)).data,
};

/** Saves a file from the server. Errors can be shown like any other error. */
export async function downloadFile(path) {
  const response = await request('GET', path);
  const name = response.headers.get('Content-Disposition')?.match(/filename="?([^";]+)"?/)?.[1] ?? 'download';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(await response.blob());
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** { page: 2, search: '' } -> '?page=2' */
export function query(values) {
  const parts = Object.entries(values).filter(([, value]) => value !== undefined && value !== null && value !== '');
  return parts.length ? `?${new URLSearchParams(parts)}` : '';
}
