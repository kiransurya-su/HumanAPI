import { MOBILE_ENV } from '@/config/env';
import { useAuthStore } from '@/store/auth.store';
import type {
  ApiErrorDetail,
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AuthResponseData,
  AuthUser,
  CollectionFieldDefinition,
  CollectionItem,
  DashboardSummary,
  DataRecordItem,
  ExportCollectionBundle,
  PaginatedRecordsResponse,
} from '@/types/api';

export class MobileApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ApiErrorDetail[],
  ) {
    super(message);
    this.name = 'MobileApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  authenticated?: boolean;
  retryOnUnauthorized?: boolean;
}

let activeRefreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    const refreshToken = useAuthStore.getState().refreshToken;
    if (!refreshToken) {
      await useAuthStore.getState().clearAuth();
      return false;
    }

    try {
      const response = await fetch(`${MOBILE_ENV.API_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        await useAuthStore.getState().clearAuth();
        return false;
      }

      const payload = (await response.json()) as ApiSuccessEnvelope<AuthResponseData>;
      if (!payload.data.session) {
        await useAuthStore.getState().clearAuth();
        return false;
      }

      await useAuthStore
        .getState()
        .setAuthenticatedSession(payload.data.user, payload.data.session);
      return true;
    } catch {
      await useAuthStore.getState().clearAuth();
      return false;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

async function rawJsonRequest<TResponse>(
  path: string,
  options: RequestOptions = {},
): Promise<TResponse> {
  const {
    method = 'GET',
    body,
    authenticated = true,
    retryOnUnauthorized = true,
  } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (authenticated) {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${MOBILE_ENV.API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new MobileApiError(
      0,
      'NETWORK_ERROR',
      `Cannot reach HumanAPI backend at ${MOBILE_ENV.API_URL}`,
    );
  }

  if (response.status === 401 && authenticated && retryOnUnauthorized) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return rawJsonRequest<TResponse>(path, { ...options, retryOnUnauthorized: false });
    }
  }

  if (!response.ok) {
    let errorBody: ApiErrorEnvelope | null = null;
    try {
      errorBody = (await response.json()) as ApiErrorEnvelope;
    } catch {
      // Ignore JSON parse errors on non-JSON failure responses
    }
    throw new MobileApiError(
      response.status,
      errorBody?.error?.code ?? 'API_ERROR',
      errorBody?.error?.message ?? `Request failed with HTTP ${response.status}`,
      errorBody?.error?.details,
    );
  }

  return (await response.json()) as TResponse;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const parsed = await rawJsonRequest<ApiSuccessEnvelope<T>>(path, options);
  return parsed.data;
}

export const authApi = {
  register(input: { email: string; password: string; displayName?: string }) {
    return apiRequest<AuthResponseData>('/api/v1/auth/register', {
      method: 'POST',
      body: input,
      authenticated: false,
    });
  },

  login(input: { email: string; password: string }) {
    return apiRequest<AuthResponseData>('/api/v1/auth/login', {
      method: 'POST',
      body: input,
      authenticated: false,
    });
  },

  logout() {
    return apiRequest<{ loggedOut: boolean }>('/api/v1/auth/logout', {
      method: 'POST',
      authenticated: true,
      retryOnUnauthorized: false,
    });
  },
};

export const usersApi = {
  getMe() {
    return apiRequest<AuthUser>('/api/v1/users/me');
  },

  updateMe(input: { displayName?: string }) {
    return apiRequest<AuthUser>('/api/v1/users/me', {
      method: 'PATCH',
      body: input,
    });
  },
};

export const analyticsApi = {
  getSummary(days = 30) {
    return apiRequest<DashboardSummary>(`/api/v1/analytics/summary?days=${days}`);
  },
};

export const collectionsApi = {
  list() {
    return apiRequest<CollectionItem[]>('/api/v1/collections');
  },

  getById(id: string) {
    return apiRequest<CollectionItem>(`/api/v1/collections/${id}`);
  },

  create(input: {
    name: string;
    description?: string | null;
    fields: CollectionFieldDefinition[];
  }) {
    return apiRequest<CollectionItem>('/api/v1/collections', {
      method: 'POST',
      body: input,
    });
  },

  update(
    id: string,
    input: {
      name?: string;
      description?: string | null;
      fields?: CollectionFieldDefinition[];
    },
  ) {
    return apiRequest<CollectionItem>(`/api/v1/collections/${id}`, {
      method: 'PATCH',
      body: input,
    });
  },

  remove(id: string) {
    return apiRequest<{ deleted: boolean }>(`/api/v1/collections/${id}`, {
      method: 'DELETE',
    });
  },
};

export const recordsApi = {
  listByCollection(collectionId: string, page = 1, limit = 25) {
    return rawJsonRequest<PaginatedRecordsResponse>(
      `/api/v1/collections/${collectionId}/records?page=${page}&limit=${limit}`,
    );
  },

  getById(recordId: string) {
    return apiRequest<DataRecordItem>(`/api/v1/records/${recordId}`);
  },

  create(collectionId: string, data: Record<string, unknown>) {
    return apiRequest<DataRecordItem>(`/api/v1/collections/${collectionId}/records`, {
      method: 'POST',
      body: { data },
    });
  },

  update(recordId: string, data: Record<string, unknown>) {
    return apiRequest<DataRecordItem>(`/api/v1/records/${recordId}`, {
      method: 'PATCH',
      body: { data },
    });
  },

  remove(recordId: string) {
    return apiRequest<{ deleted: boolean }>(`/api/v1/records/${recordId}`, {
      method: 'DELETE',
    });
  },

  importJson(collectionId: string, records: Array<Record<string, unknown>>) {
    return apiRequest<{ importedCount: number }>(
      `/api/v1/collections/${collectionId}/records/import`,
      {
        method: 'POST',
        body: { records },
      },
    );
  },

  exportJson(collectionId: string, archive = false) {
    return apiRequest<ExportCollectionBundle>(
      `/api/v1/collections/${collectionId}/records/export?archive=${archive ? 'true' : 'false'}`,
    );
  },
};
