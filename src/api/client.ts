import { ApiError, type ApiResponse } from './types';

let authToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  authToken = token;
}

export function getApiAuthToken(): string | null {
  return authToken;
}

function getBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:8080/api').replace(/\/+$/, '');
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query } = options;
  const url = new URL(`${getBaseUrl()}${path}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Tidak dapat terhubung ke server API JoPOS.', 0, 'NETWORK_ERROR');
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errPayload = payload as { message?: string; code?: string; details?: Record<string, string> } | null;
    throw new ApiError(
      errPayload?.message ?? `Permintaan gagal dengan status ${response.status}`,
      response.status,
      errPayload?.code ?? 'HTTP_ERROR',
      errPayload?.details,
    );
  }

  const wrapped = payload as ApiResponse<T> | T;
  if (
    wrapped &&
    typeof wrapped === 'object' &&
    'data' in wrapped &&
    'success' in wrapped
  ) {
    return (wrapped as ApiResponse<T>).data;
  }
  return wrapped as T;
}
