/**
 * Central API client for QRConnect backend.
 * Automatically attaches Authorization header and handles errors.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getToken(): string | null {
  return localStorage.getItem('token');
}

function getSessionId(): string | null {
  let sessionId = localStorage.getItem('visitorSessionId');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem('visitorSessionId', sessionId);
  }
  return sessionId;
}

interface RequestOptions extends RequestInit {
  visitor?: boolean; // if true, use session-id instead of bearer token
  visitorName?: string;
}

async function request<T = unknown>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { visitor = false, visitorName, ...init } = options;

  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string>),
  };

  // Don't set Content-Type for FormData — browser does it automatically
  if (!(init.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (visitor) {
    const sessionId = getSessionId();
    if (sessionId) headers['x-session-id'] = sessionId;
    if (visitorName) headers['x-visitor-name'] = visitorName;
  } else {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...init,
    headers,
  });

  // Handle 204 No Content
  if (response.status === 204) return undefined as T;

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || `HTTP ${response.status}`);
    (error as any).status = response.status;
    (error as any).errors = data.errors;
    throw error;
  }

  return data as T;
}

// ---- Auth ----
export const authApi = {
  register: (data: { name: string; username: string; phone: string; password: string }) =>
    request<{ token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  login: (data: { phone: string; password: string }) =>
    request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getMe: () => request<{ user: any }>('/auth/me'),

  updateProfile: (data: { name?: string; username?: string }) =>
    request<{ user: any }>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};

// ---- Endpoints ----
export const endpointsApi = {
  list: (params?: { type?: string; status?: string; search?: string }) => {
    const query = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return request<{ endpoints: any[] }>(`/endpoints${query}`);
  },

  create: (data: {
    name: string;
    type: string;
    retentionDays?: number;
    accessControl?: {
      isPublic?: boolean;
      requiresPassword?: boolean;
      password?: string;
      requiresApproval?: boolean;
    };
  }) =>
    request<{ endpoint: any }>('/endpoints', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getById: (id: string) =>
    request<{ endpoint: any; conversations: any[] }>(`/endpoints/${id}`),

  update: (id: string, data: Partial<any>) =>
    request<{ endpoint: any }>(`/endpoints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  delete: (id: string) =>
    request<{ message: string }>(`/endpoints/${id}`, { method: 'DELETE' }),

  getQr: (id: string) =>
    request<{ qrDataUrl: string; token: string; url: string }>(`/endpoints/${id}/qr`),

  blockParticipant: (endpointId: string, conversationId: string) =>
    request<{ message: string }>(`/endpoints/${endpointId}/participants/${conversationId}/block`, {
      method: 'POST',
    }),

  approveParticipant: (endpointId: string, conversationId: string) =>
    request<{ message: string }>(`/endpoints/${endpointId}/participants/${conversationId}/approve`, {
      method: 'POST',
    }),
};

// ---- Conversations (owner) ----
export const conversationsApi = {
  list: (params?: { endpointId?: string; status?: string; search?: string }) => {
    const query = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return request<{ conversations: any[] }>(`/conversations${query}`);
  },

  getMessages: (conversationId: string) =>
    request<{ conversation: any; messages: any[] }>(`/conversations/${conversationId}/messages`),

  sendMessage: (conversationId: string, text: string) =>
    request<{ message: any }>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  sendFile: (conversationId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<{ message: any }>(`/conversations/${conversationId}/messages/upload`, {
      method: 'POST',
      body: formData,
    });
  },
};

// ---- Visitor API ----
export const visitorApi = {
  getEndpoint: (token: string) =>
    request<{ endpoint: any }>(`/visitor/endpoint/${token}`),

  connect: (data: { token: string; visitorName: string; password?: string }) =>
    request<{ sessionId: string; conversation: any; requiresApproval: boolean }>(
      '/visitor/connect',
      {
        method: 'POST',
        body: JSON.stringify(data),
        visitor: true,
      }
    ),

  getConversation: (conversationId: string) =>
    request<{ conversation: any; messages: any[] }>(
      `/visitor/conversation/${conversationId}`,
      { visitor: true }
    ),

  sendMessage: (conversationId: string, text: string) =>
    request<{ message: any }>('/visitor/message', {
      method: 'POST',
      body: JSON.stringify({ conversationId, text }),
      visitor: true,
    }),

  sendFile: (conversationId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('conversationId', conversationId);
    return request<{ message: any }>('/visitor/message/upload', {
      method: 'POST',
      body: formData,
      visitor: true,
    });
  },

  uploadFileDrop: (endpointToken: string, files: File[], visitorName: string) => {
    const formData = new FormData();
    formData.append('endpointToken', endpointToken);
    files.forEach((f) => formData.append('files', f));
    return request<{ files: any[]; message: string }>('/visitor/upload', {
      method: 'POST',
      body: formData,
      visitor: true,
      visitorName,
    });
  },
};

// ---- Files (owner) ----
export const filesApi = {
  list: (params?: { endpointId?: string }) => {
    const query = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return request<{ files: any[] }>(`/files${query}`);
  },

  downloadUrl: (fileId: string) => `${BASE_URL}/files/${fileId}/download`,

  delete: (fileId: string) =>
    request<{ message: string }>(`/files/${fileId}`, { method: 'DELETE' }),

  analytics: () => request<any>('/files/analytics'),
};

// ---- Analytics ----
export const analyticsApi = {
  overview: () => request<any>('/analytics/overview'),
  dashboard: () => request<any>('/analytics/dashboard'),
  recentActivity: () => request<{ events: any[] }>('/analytics/recent-activity'),
};

// ---- Helpers ----
export { getSessionId, getToken };
export const UPLOAD_BASE = BASE_URL.replace('/api', '');
