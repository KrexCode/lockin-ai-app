// Clean API client for LockIn Spring Boot backend.
// Uses HttpOnly session cookies (credentials: 'include') and zero browser localStorage/sessionStorage.

function normalizeApiBase(raw) {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

const API_BASE = normalizeApiBase(import.meta.env.VITE_API_BASE_URL);

export const TAB_CLIENT_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

let sessionExpiredHandler = null;

export function setSessionExpiredHandler(fn) {
  sessionExpiredHandler = typeof fn === 'function' ? fn : null;
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request(path, options = {}, { notifyOn401 = true } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json().catch(() => null) : null;

  if (res.status === 401 && notifyOn401 && sessionExpiredHandler) {
    const expiredMsg =
      body?.message ||
      body?.error ||
      'Your 24-hour session has expired. Please sign in again.';
    sessionExpiredHandler(expiredMsg);
  }

  if (!res.ok) {
    const msg = body?.message || body?.error || `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, body);
  }

  return body;
}

export const authApi = {
  requestRegisterOtp(payload) {
    return request(
      '/api/auth/register/request-otp',
      { method: 'POST', body: JSON.stringify(payload) },
      { notifyOn401: false }
    );
  },

  verifyRegisterOtp(payload) {
    return request(
      '/api/auth/register/verify-otp',
      { method: 'POST', body: JSON.stringify(payload) },
      { notifyOn401: false }
    );
  },

  login(payload) {
    return request(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      { notifyOn401: false }
    );
  },

  logout() {
    return request('/api/auth/logout', { method: 'POST' }, { notifyOn401: false });
  },

  me() {
    return request('/api/auth/me', { method: 'GET' }, { notifyOn401: false });
  },

  requestForgotOtp(payload) {
    return request(
      '/api/auth/forgot/request-otp',
      { method: 'POST', body: JSON.stringify(payload) },
      { notifyOn401: false }
    );
  },

  resetPassword(payload) {
    return request(
      '/api/auth/forgot/reset-password',
      { method: 'POST', body: JSON.stringify(payload) },
      { notifyOn401: false }
    );
  },

  changePassword(payload) {
    return request(
      '/api/auth/change-password',
      { method: 'POST', body: JSON.stringify(payload) },
      { notifyOn401: true }
    );
  },
};

export const workspaceApi = {
  getWorkspace() {
    return request(`/api/workspace?t=${Date.now()}`, { method: 'GET' }, { notifyOn401: true });
  },

  saveWorkspace(data) {
    return request(
      '/api/workspace',
      {
        method: 'PUT',
        body: JSON.stringify({ data, clientId: TAB_CLIENT_ID }),
      },
      { notifyOn401: true }
    );
  },

  openSyncStream({ onConnected, onUpdate, onError }) {
    if (typeof EventSource === 'undefined') return null;
    const source = new EventSource(`${API_BASE}/api/sync/stream`, { withCredentials: true });
    source.onopen = () => {
      onConnected?.();
    };
    source.addEventListener('connected', () => {
      onConnected?.();
    });
    source.addEventListener('workspace-updated', (ev) => {
      try {
        const parsed = JSON.parse(ev.data || '{}');
        if (parsed?.sourceClientId === TAB_CLIENT_ID) return;
        onUpdate?.(parsed);
      } catch {
        onUpdate?.({});
      }
    });
    source.onerror = () => {
      onError?.();
    };
    return source;
  },
};

export const aiApi = {
  chat(payload) {
    return request(
      '/api/ai/chat',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { notifyOn401: true }
    );
  },
};

export const healthApi = {
  async ping() {
    const res = await fetch(`${API_BASE}/api/health?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new ApiError('Health check failed.', res.status);
    }
    return res.json().catch(() => ({ status: 'UP' }));
  },
};
