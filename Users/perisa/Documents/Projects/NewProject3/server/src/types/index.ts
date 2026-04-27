import { Request } from 'express';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface User {
  id: number;
  username: string;
  email: string;
  created_at: string;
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

export interface AuthPayload {
  userId: number;
  username: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

// Extend express Request type globally
declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}
