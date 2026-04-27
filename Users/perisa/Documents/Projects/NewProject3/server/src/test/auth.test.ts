import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createTestDb, createTestApp } from './helpers';

describe('Auth API', () => {
  let app: ReturnType<typeof createTestApp>;

  beforeEach(() => {
    const db = createTestDb();
    app = createTestApp(db);
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns 201 with token', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'alice', email: 'alice@example.com', password: 'password123' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toMatchObject({
        username: 'alice',
        email: 'alice@example.com',
      });
      expect(res.body.user).not.toHaveProperty('password');
    });

    it('returns 400 for duplicate email', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ username: 'alice', email: 'alice@example.com', password: 'password123' });

      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'alice2', email: 'alice@example.com', password: 'password456' });

      expect(res.status).toBe(400);
      expect(res.body.errors[0].field).toBe('email');
      expect(res.body.errors[0].message).toMatch(/already registered/i);
    });

    it('returns 400 for missing username', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'alice@example.com', password: 'password123' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
    });

    it('returns 400 for missing email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'alice', password: 'password123' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
    });

    it('returns 400 for short password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'alice', email: 'alice@example.com', password: '123' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
    });

    it('returns 400 for invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'alice', email: 'not-an-email', password: 'password123' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/auth/register')
        .send({ username: 'alice', email: 'alice@example.com', password: 'password123' });
    });

    it('returns 200 with token for valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@example.com', password: 'password123' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toMatchObject({ username: 'alice', email: 'alice@example.com' });
    });

    it('returns 401 for wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@example.com', password: 'wrongpassword' });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it('returns 401 for unknown email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'unknown@example.com', password: 'password123' });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it('returns 400 for missing email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ password: 'password123' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
    });

    it('returns 400 for missing password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'alice@example.com' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
    });
  });
});
