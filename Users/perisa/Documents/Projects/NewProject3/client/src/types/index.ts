export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface User {
  id: number;
  username: string;
  email: string;
  created_at?: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  position: number;
  created_by: number;
  creator_username: string;
  created_at: string;
  updated_at: string;
}

export interface BoardState {
  todo: Task[];
  in_progress: Task[];
  done: Task[];
}

export interface AuthPayload {
  userId: number;
  username: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiError {
  errors?: Array<{ field: string; message: string }>;
  error?: string;
}
