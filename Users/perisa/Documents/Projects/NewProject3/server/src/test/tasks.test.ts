import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestDb, createTestApp, createTestUserAndToken } from './helpers';
import Database from 'better-sqlite3';

describe('Tasks API', () => {
  let app: ReturnType<typeof createTestApp>;
  let db: Database.Database;
  let token: string;
  let userId: number;

  beforeEach(async () => {
    db = createTestDb();
    app = createTestApp(db);
    const result = await createTestUserAndToken(db);
    token = result.token;
    userId = result.userId;
  });

  describe('GET /api/tasks', () => {
    it('returns empty array initially', async () => {
      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.tasks).toEqual([]);
    });

    it('returns tasks with creator_username after creation', async () => {
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Test task', description: 'Test description' });

      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.tasks).toHaveLength(1);
      expect(res.body.tasks[0]).toMatchObject({
        title: 'Test task',
        creator_username: 'testuser',
        status: 'todo',
      });
    });

    it('returns 401 without token', async () => {
      const res = await request(app).get('/api/tasks');
      expect(res.status).toBe(401);
    });

    it('returns 401 with invalid token', async () => {
      const res = await request(app)
        .get('/api/tasks')
        .set('Authorization', 'Bearer invalid-token');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/tasks', () => {
    it('creates a task with auto-assigned position', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'New task', description: 'Some description' });

      expect(res.status).toBe(201);
      expect(res.body.task).toMatchObject({
        title: 'New task',
        description: 'Some description',
        status: 'todo',
        position: 0,
        creator_username: 'testuser',
      });
    });

    it('assigns incrementing positions', async () => {
      await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Task 1' });

      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Task 2' });

      expect(res.body.task.position).toBe(1);
    });

    it('returns 400 if title is missing', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ description: 'No title' });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].field).toBe('title');
    });

    it('returns 400 if title exceeds max length', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'a'.repeat(201) });

      expect(res.status).toBe(400);
    });

    it('returns 401 without token', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .send({ title: 'Task' });
      expect(res.status).toBe(401);
    });
  });

  describe('PUT /api/tasks/:id', () => {
    let taskId: number;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Original title', description: 'Original desc' });
      taskId = res.body.task.id as number;
    });

    it('updates title and description', async () => {
      const res = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Updated title', description: 'Updated desc' });

      expect(res.status).toBe(200);
      expect(res.body.task).toMatchObject({
        title: 'Updated title',
        description: 'Updated desc',
      });
    });

    it('returns 404 for unknown task id', async () => {
      const res = await request(app)
        .put('/api/tasks/99999')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Title', description: '' });

      expect(res.status).toBe(404);
      expect(res.body.error).toMatch(/not found/i);
    });

    it('returns 400 if title is missing', async () => {
      const res = await request(app)
        .put(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ description: 'desc only' });

      expect(res.status).toBe(400);
    });

    it('returns 401 without token', async () => {
      const res = await request(app)
        .put(`/api/tasks/${taskId}`)
        .send({ title: 'Title' });
      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /api/tasks/:id/move', () => {
    let task1Id: number;
    let task2Id: number;
    let task3Id: number;

    beforeEach(async () => {
      const r1 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Task 1' });
      task1Id = r1.body.task.id as number;

      const r2 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Task 2' });
      task2Id = r2.body.task.id as number;

      const r3 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Task 3' });
      task3Id = r3.body.task.id as number;
    });

    it('moves a task to another column', async () => {
      const res = await request(app)
        .patch(`/api/tasks/${task1Id}/move`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'in_progress', position: 0 });

      expect(res.status).toBe(200);
      const movedTask = res.body.tasks.find(
        (t: { id: number; status: string }) => t.id === task1Id,
      );
      expect(movedTask.status).toBe('in_progress');
      expect(movedTask.position).toBe(0);
    });

    it('positions in source column are compacted after move', async () => {
      await request(app)
        .patch(`/api/tasks/${task1Id}/move`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'in_progress', position: 0 });

      // task2 and task3 should now be at positions 0 and 1 in todo
      const getRes = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`);

      const todoTasks = getRes.body.tasks.filter(
        (t: { status: string }) => t.status === 'todo',
      ) as Array<{ id: number; position: number }>;

      expect(todoTasks).toHaveLength(2);
      todoTasks.sort((a, b) => a.position - b.position);
      expect(todoTasks[0].id).toBe(task2Id);
      expect(todoTasks[0].position).toBe(0);
      expect(todoTasks[1].id).toBe(task3Id);
      expect(todoTasks[1].position).toBe(1);
    });

    it('reorders within the same column', async () => {
      // Move task1 to position 2 (after task3)
      const res = await request(app)
        .patch(`/api/tasks/${task1Id}/move`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'todo', position: 2 });

      expect(res.status).toBe(200);

      const getRes = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`);

      const todoTasks = (getRes.body.tasks as Array<{ id: number; status: string; position: number }>)
        .filter((t) => t.status === 'todo')
        .sort((a, b) => a.position - b.position);

      expect(todoTasks[0].id).toBe(task2Id);
      expect(todoTasks[1].id).toBe(task3Id);
      expect(todoTasks[2].id).toBe(task1Id);
    });

    it('returns 404 for unknown task id', async () => {
      const res = await request(app)
        .patch('/api/tasks/99999/move')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'done', position: 0 });

      expect(res.status).toBe(404);
    });

    it('returns 400 for invalid status', async () => {
      const res = await request(app)
        .patch(`/api/tasks/${task1Id}/move`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'invalid_status', position: 0 });

      expect(res.status).toBe(400);
    });

    it('returns 401 without token', async () => {
      const res = await request(app)
        .patch(`/api/tasks/${task1Id}/move`)
        .send({ status: 'done', position: 0 });
      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /api/tasks/:id', () => {
    let task1Id: number;
    let task2Id: number;
    let task3Id: number;

    beforeEach(async () => {
      const r1 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Task 1' });
      task1Id = r1.body.task.id as number;

      const r2 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Task 2' });
      task2Id = r2.body.task.id as number;

      const r3 = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Task 3' });
      task3Id = r3.body.task.id as number;
    });

    it('deletes a task and returns 200', async () => {
      const res = await request(app)
        .delete(`/api/tasks/${task1Id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/deleted/i);
    });

    it('reindexes remaining tasks after deletion', async () => {
      // Delete task1 (position 0)
      await request(app)
        .delete(`/api/tasks/${task1Id}`)
        .set('Authorization', `Bearer ${token}`);

      const getRes = await request(app)
        .get('/api/tasks')
        .set('Authorization', `Bearer ${token}`);

      const todoTasks = (getRes.body.tasks as Array<{ id: number; status: string; position: number }>)
        .filter((t) => t.status === 'todo')
        .sort((a, b) => a.position - b.position);

      expect(todoTasks).toHaveLength(2);
      expect(todoTasks[0].id).toBe(task2Id);
      expect(todoTasks[0].position).toBe(0);
      expect(todoTasks[1].id).toBe(task3Id);
      expect(todoTasks[1].position).toBe(1);
    });

    it('returns 404 for unknown task id', async () => {
      const res = await request(app)
        .delete('/api/tasks/99999')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.error).toMatch(/not found/i);
    });

    it('returns 401 without token', async () => {
      const res = await request(app).delete(`/api/tasks/${task1Id}`);
      expect(res.status).toBe(401);
    });
  });

  describe('Auth enforcement on all task routes', () => {
    it('GET /api/tasks returns 401 without JWT', async () => {
      expect((await request(app).get('/api/tasks')).status).toBe(401);
    });
    it('POST /api/tasks returns 401 without JWT', async () => {
      expect((await request(app).post('/api/tasks').send({ title: 'T' })).status).toBe(401);
    });
    it('PUT /api/tasks/1 returns 401 without JWT', async () => {
      expect((await request(app).put('/api/tasks/1').send({ title: 'T' })).status).toBe(401);
    });
    it('PATCH /api/tasks/1/move returns 401 without JWT', async () => {
      expect(
        (await request(app).patch('/api/tasks/1/move').send({ status: 'done', position: 0 }))
          .status,
      ).toBe(401);
    });
    it('DELETE /api/tasks/1 returns 401 without JWT', async () => {
      expect((await request(app).delete('/api/tasks/1')).status).toBe(401);
    });
  });
});
