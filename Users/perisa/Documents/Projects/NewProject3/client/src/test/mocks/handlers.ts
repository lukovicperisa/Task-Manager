import { http, HttpResponse } from 'msw';
import { Task, User } from '../../types';

const mockUser: User = {
  id: 1,
  username: 'testuser',
  email: 'test@example.com',
  created_at: '2024-01-15T10:00:00.000Z',
};

const mockToken = 'mock-jwt-token';

const mockTasks: Task[] = [
  {
    id: 1,
    title: 'First task',
    description: 'Description of first task',
    status: 'todo',
    position: 0,
    created_by: 1,
    creator_username: 'testuser',
    created_at: '2024-01-15T10:00:00.000Z',
    updated_at: '2024-01-15T10:00:00.000Z',
  },
  {
    id: 2,
    title: 'Second task',
    description: 'In progress task',
    status: 'in_progress',
    position: 0,
    created_by: 1,
    creator_username: 'testuser',
    created_at: '2024-01-15T11:00:00.000Z',
    updated_at: '2024-01-15T11:00:00.000Z',
  },
  {
    id: 3,
    title: 'Done task',
    description: 'Completed task',
    status: 'done',
    position: 0,
    created_by: 1,
    creator_username: 'testuser',
    created_at: '2024-01-15T12:00:00.000Z',
    updated_at: '2024-01-15T12:00:00.000Z',
  },
];

export const handlers = [
  // Auth
  http.post('/api/auth/login', async ({ request }) => {
    const body = await request.json() as { email: string; password: string };
    if (body.email === 'test@example.com' && body.password === 'password123') {
      return HttpResponse.json({ token: mockToken, user: mockUser });
    }
    return HttpResponse.json({ error: 'Invalid email or password' }, { status: 401 });
  }),

  http.post('/api/auth/register', async ({ request }) => {
    const body = await request.json() as { username: string; email: string; password: string };
    if (body.email === 'existing@example.com') {
      return HttpResponse.json(
        { errors: [{ field: 'email', message: 'Email is already registered' }] },
        { status: 400 },
      );
    }
    return HttpResponse.json({ token: mockToken, user: { ...mockUser, username: body.username, email: body.email } }, { status: 201 });
  }),

  // Tasks
  http.get('/api/tasks', () => {
    return HttpResponse.json({ tasks: mockTasks });
  }),

  http.post('/api/tasks', async ({ request }) => {
    const body = await request.json() as { title: string; description?: string };
    const newTask: Task = {
      id: 99,
      title: body.title,
      description: body.description ?? '',
      status: 'todo',
      position: mockTasks.filter((t) => t.status === 'todo').length,
      created_by: 1,
      creator_username: 'testuser',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    return HttpResponse.json({ task: newTask }, { status: 201 });
  }),

  http.put('/api/tasks/:id', async ({ params, request }) => {
    const id = parseInt(params.id as string, 10);
    const body = await request.json() as { title: string; description?: string };
    const task = mockTasks.find((t) => t.id === id);
    if (!task) {
      return HttpResponse.json({ error: 'Task not found' }, { status: 404 });
    }
    return HttpResponse.json({
      task: { ...task, title: body.title, description: body.description ?? task.description },
    });
  }),

  http.patch('/api/tasks/:id/move', async ({ params, request }) => {
    const id = parseInt(params.id as string, 10);
    const body = await request.json() as { status: string; position: number };
    const task = mockTasks.find((t) => t.id === id);
    if (!task) {
      return HttpResponse.json({ error: 'Task not found' }, { status: 404 });
    }
    return HttpResponse.json({
      tasks: [{ id, status: body.status, position: body.position }],
    });
  }),

  http.delete('/api/tasks/:id', ({ params }) => {
    const id = parseInt(params.id as string, 10);
    const task = mockTasks.find((t) => t.id === id);
    if (!task) {
      return HttpResponse.json({ error: 'Task not found' }, { status: 404 });
    }
    return HttpResponse.json({ message: 'Task deleted' });
  }),
];
