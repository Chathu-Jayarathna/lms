import { ApiResponse, ApiClientError } from '../types/api';
import { AuthResponseData, CurrentUserResponseData, User } from '../types/auth';

const TOKEN_STORAGE_KEY = 'tgl_lms_auth_token';

let inMemoryToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

export const tokenStorage = {
  get(): string | null {
    if (inMemoryToken) return inMemoryToken;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        inMemoryToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // LocalStorage might be restricted
    }
    return inMemoryToken;
  },
  set(token: string): void {
    inMemoryToken = token;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      }
    } catch {
      // Ignore storage errors
    }
  },
  clear(): void {
    inMemoryToken = null;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  },
};

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { params, headers = {}, ...restOptions } = options;

  let url = endpoint;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined) {
        searchParams.append(key, String(val));
      }
    });
    const qs = searchParams.toString();
    if (qs) {
      url += (url.includes('?') ? '&' : '?') + qs;
    }
  }

  const token = tokenStorage.get();
  const isFormData = restOptions.body instanceof FormData;
  const requestHeaders: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(headers as Record<string, string>),
  };

  if (token) {
    requestHeaders['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...restOptions,
      headers: requestHeaders,
      credentials: 'include', // Ensures HttpOnly session cookies are transmitted
    });
  } catch (networkError: unknown) {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      networkError instanceof Error ? networkError.message : 'Unable to connect to server. Please check your connection.'
    );
  }

  // Handle 401 Unauthorized specifically for session expiration
  if (response.status === 401) {
    if (onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
  }

  let json: ApiResponse<T>;
  try {
    json = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiClientError(
      response.status,
      'INVALID_RESPONSE',
      `Unexpected server response (HTTP ${response.status})`
    );
  }

  if (!response.ok || !json.success) {
    const errorDetail = !json.success ? json.error : null;
    const errorCode = errorDetail?.code || `HTTP_${response.status}`;
    const errorMessage = errorDetail?.message || response.statusText || 'An unexpected error occurred';
    throw new ApiClientError(response.status, errorCode, errorMessage, errorDetail?.details);
  }

  return json.data;
}

export const api = {
  get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { method: 'GET', ...options });
  },

  post<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...options,
    });
  },

  postFormData<T>(endpoint: string, formData: FormData, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      method: 'POST',
      body: formData,
      ...options,
    });
  },

  put<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...options,
    });
  },

  patch<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...options,
    });
  },

  delete<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { method: 'DELETE', ...options });
  },

  auth: {
    async login(credentials: { email: string; password: string }): Promise<AuthResponseData> {
      const data = await api.post<AuthResponseData>('/api/v1/auth/login', credentials);
      if (data.token) {
        tokenStorage.set(data.token);
      }
      return data;
    },

    async register(userData: { name: string; email: string; password: string }): Promise<AuthResponseData> {
      const data = await api.post<AuthResponseData>('/api/v1/auth/register', userData);
      if (data.token) {
        tokenStorage.set(data.token);
      }
      return data;
    },

    async me(): Promise<{ user: User }> {
      return api.get<CurrentUserResponseData>('/api/v1/auth/me');
    },

    async logout(): Promise<void> {
      try {
        await api.post<null>('/api/v1/auth/logout');
      } finally {
        tokenStorage.clear();
      }
    },
  },

  health: {
    async check(): Promise<{
      status: string;
      service: string;
      environment: string;
      uptime: number;
      timestamp: string;
      version: string;
    }> {
      return api.get('/api/v1/health');
    },
  },
};
