import { Task, TaskStatus, AuthResponse, ApiError } from '../types';

const BASE_URL = '';

function getToken(): string | null {
  return localStorage.getItem('token');
}

class ApiRequestError extends Error {
  public status: number;
  public data: ApiError;

  constructor(message: string, status: number, data: ApiError) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.data = data;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return undefined as T;
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    throw new ApiRequestError(
      `Request failed with status ${response.status}`,
      response.status,
      data as ApiError,
    );
  }

  return data as T;
}

export { ApiRequestError };

export function getTasks(): Promise<{ tasks: Task[] }> {
  return request<{ tasks: Task[] }>('/api/tasks');
}

export function createTask(data: {
  title: string;
  description?: string;
}): Promise<{ task: Task }> {
  return request<{ task: Task }>('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateTask(
  id: number,
  data: { title: string; description?: string },
): Promise<{ task: Task }> {
  return request<{ task: Task }>(`/api/tasks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function moveTask(
  id: number,
  data: { status: TaskStatus; position: number },
): Promise<{ tasks: Array<{ id: number; status: TaskStatus; position: number }> }> {
  return request<{ tasks: Array<{ id: number; status: TaskStatus; position: number }> }>(
    `/api/tasks/${id}/move`,
    {
      method: 'PATCH',
      body: JSON.stringify(data),
    },
  );
}

export function deleteTask(id: number): Promise<void> {
  return request<void>(`/api/tasks/${id}`, {
    method: 'DELETE',
  });
}

export function login(data: { email: string; password: string }): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function register(data: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}
