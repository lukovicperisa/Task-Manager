import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { errorHandler } from '../middleware/errorHandler';

const TEST_JWT_SECRET = 'test_secret_for_testing_only_32chars_long';

// Override JWT_SECRET for tests before importing config-dependent modules
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.NODE_ENV = 'test';

function loadSchema(): string {
  const schemaPath = path.resolve(__dirname, '..', 'db', 'schema.sql');
  return fs.readFileSync(schemaPath, 'utf-8');
}

export function createTestDb(): Database.Database {
  const db = new Database(':memory:');
  const schema = loadSchema();
  db.exec(schema);
  return db;
}

export function createTestApp(db: Database.Database): express.Application {
  // Dynamically create routes with the test db injected
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  // Import controllers that use the db directly — we need to override the db module.
  // To properly inject the test db, we create inline route handlers:

  const { body, param } = require('express-validator');
  const { validationResult } = require('express-validator');
  const rateLimit = require('express-rate-limit');
  const jwtLib = require('jsonwebtoken');
  const bcryptLib = require('bcrypt');

  // Validate helper
  function validate(req: express.Request, res: express.Response, next: express.NextFunction) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const formatted = errors.array().map((e: { type: string; path: string; msg: string }) => ({
        field: e.type === 'field' ? e.path : 'unknown',
        message: e.msg,
      }));
      res.status(400).json({ errors: formatted });
      return;
    }
    next();
  }

  // Auth middleware
  function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const token = authHeader.slice(7);
    try {
      const decoded = jwtLib.verify(token, TEST_JWT_SECRET) as {
        userId: number;
        username: string;
      };
      (req as express.Request & { user: { userId: number; username: string } }).user = {
        userId: decoded.userId,
        username: decoded.username,
      };
      next();
    } catch {
      res.status(401).json({ error: 'Authentication required' });
    }
  }

  // Auth router
  const authRouter = express.Router();
  const authRateLimiter = rateLimit({ windowMs: 60000, max: 100 });

  authRouter.post(
    '/register',
    authRateLimiter,
    [
      body('username').trim().notEmpty().withMessage('Username is required').isLength({ max: 50 }),
      body('email').trim().isEmail().withMessage('Email must be valid').normalizeEmail(),
      body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    ],
    validate,
    async (req: express.Request, res: express.Response, next: express.NextFunction) => {
      try {
        const { username, email, password } = req.body as {
          username: string;
          email: string;
          password: string;
        };
        const existing = db
          .prepare('SELECT id FROM users WHERE email = ?')
          .get(email) as { id: number } | undefined;
        if (existing) {
          res.status(400).json({ errors: [{ field: 'email', message: 'Email is already registered' }] });
          return;
        }
        const hashed = await bcryptLib.hash(password, 10);
        const result = db
          .prepare('INSERT INTO users (username, email, password) VALUES (?, ?, ?)')
          .run(username.trim(), email, hashed);
        const userId = result.lastInsertRowid as number;
        const user = db
          .prepare('SELECT id, username, email, created_at FROM users WHERE id = ?')
          .get(userId) as { id: number; username: string; email: string; created_at: string };
        const token = jwtLib.sign({ userId: user.id, username: user.username }, TEST_JWT_SECRET, {
          expiresIn: '24h',
        });
        res.status(201).json({ token, user });
      } catch (err) {
        next(err);
      }
    },
  );

  authRouter.post(
    '/login',
    authRateLimiter,
    [
      body('email').trim().isEmail().withMessage('Email must be valid').normalizeEmail(),
      body('password').notEmpty().withMessage('Password is required'),
    ],
    validate,
    async (req: express.Request, res: express.Response, next: express.NextFunction) => {
      try {
        const { email, password } = req.body as { email: string; password: string };
        const user = db
          .prepare('SELECT id, username, email, password, created_at FROM users WHERE email = ?')
          .get(email) as
          | { id: number; username: string; email: string; password: string; created_at: string }
          | undefined;
        if (!user) {
          res.status(401).json({ error: 'Invalid email or password' });
          return;
        }
        const match = await bcryptLib.compare(password, user.password);
        if (!match) {
          res.status(401).json({ error: 'Invalid email or password' });
          return;
        }
        const token = jwtLib.sign({ userId: user.id, username: user.username }, TEST_JWT_SECRET, {
          expiresIn: '24h',
        });
        const { password: _pw, ...safeUser } = user;
        res.status(200).json({ token, user: safeUser });
      } catch (err) {
        next(err);
      }
    },
  );

  // Tasks router
  const tasksRouter = express.Router();
  tasksRouter.use(authenticate);

  const TASK_JOIN = `
    SELECT t.*, u.username AS creator_username
    FROM tasks t
    JOIN users u ON t.created_by = u.id
  `;

  tasksRouter.get('/', (req, res, next) => {
    try {
      const tasks = db.prepare(`${TASK_JOIN} ORDER BY t.status, t.position ASC`).all();
      res.status(200).json({ tasks });
    } catch (err) {
      next(err);
    }
  });

  tasksRouter.post(
    '/',
    [
      body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 200 }),
      body('description').optional().isLength({ max: 2000 }),
    ],
    validate,
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      try {
        const { title, description = '' } = req.body as {
          title: string;
          description?: string;
        };
        const userId = (req as express.Request & { user: { userId: number } }).user.userId;
        const maxRow = db
          .prepare("SELECT COALESCE(MAX(position) + 1, 0) AS next_pos FROM tasks WHERE status = 'todo'")
          .get() as { next_pos: number };
        const result = db
          .prepare("INSERT INTO tasks (title, description, status, position, created_by) VALUES (?, ?, 'todo', ?, ?)")
          .run(title.trim(), description, maxRow.next_pos, userId);
        const task = db.prepare(`${TASK_JOIN} WHERE t.id = ?`).get(result.lastInsertRowid);
        res.status(201).json({ task });
      } catch (err) {
        next(err);
      }
    },
  );

  tasksRouter.put(
    '/:id',
    [
      body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 200 }),
      body('description').optional().isLength({ max: 2000 }),
    ],
    validate,
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      try {
        const taskId = parseInt(req.params.id, 10);
        const { title, description } = req.body as {
          title: string;
          description?: string;
        };
        const existing = db.prepare('SELECT id FROM tasks WHERE id = ?').get(taskId);
        if (!existing) {
          res.status(404).json({ error: 'Task not found' });
          return;
        }
        db.prepare("UPDATE tasks SET title = ?, description = ?, updated_at = datetime('now') WHERE id = ?").run(
          title.trim(),
          description ?? '',
          taskId,
        );
        const task = db.prepare(`${TASK_JOIN} WHERE t.id = ?`).get(taskId);
        res.status(200).json({ task });
      } catch (err) {
        next(err);
      }
    },
  );

  tasksRouter.patch(
    '/:id/move',
    [
      param('id').isInt({ min: 1 }),
      body('status').isIn(['todo', 'in_progress', 'done']).withMessage('Invalid status'),
      body('position').isInt({ min: 0 }).withMessage('Position must be a non-negative integer'),
    ],
    validate,
    (req: express.Request, res: express.Response, next: express.NextFunction) => {
      try {
        const taskId = parseInt(req.params.id, 10);
        const { status: destStatus, position: destPosition } = req.body as {
          status: string;
          position: number;
        };
        const task = db.prepare('SELECT id, status, position FROM tasks WHERE id = ?').get(taskId) as
          | { id: number; status: string; position: number }
          | undefined;
        if (!task) {
          res.status(404).json({ error: 'Task not found' });
          return;
        }

        const affectedStatuses = new Set([task.status, destStatus]);

        const doMove = db.transaction(() => {
          const srcStatus = task.status;
          const srcPosition = task.position;

          db.prepare('UPDATE tasks SET position = position - 1 WHERE status = ? AND position > ? AND id != ?').run(
            srcStatus,
            srcPosition,
            taskId,
          );

          let adjustedDestPos = destPosition;
          if (srcStatus === destStatus && destPosition > srcPosition) {
            adjustedDestPos = destPosition - 1;
          }

          if (srcStatus !== destStatus || destPosition !== srcPosition) {
            db.prepare('UPDATE tasks SET position = position + 1 WHERE status = ? AND position >= ? AND id != ?').run(
              destStatus,
              adjustedDestPos,
              taskId,
            );
          }

          db.prepare("UPDATE tasks SET status = ?, position = ?, updated_at = datetime('now') WHERE id = ?").run(
            destStatus,
            adjustedDestPos,
            taskId,
          );
        });

        doMove();

        const updatedTasks: Array<{ id: number; status: string; position: number }> = [];
        for (const status of affectedStatuses) {
          const rows = db
            .prepare('SELECT id, status, position FROM tasks WHERE status = ? ORDER BY position ASC')
            .all(status) as Array<{ id: number; status: string; position: number }>;
          updatedTasks.push(...rows);
        }

        res.status(200).json({ tasks: updatedTasks });
      } catch (err) {
        next(err);
      }
    },
  );

  tasksRouter.delete('/:id', (req, res, next) => {
    try {
      const taskId = parseInt(req.params.id, 10);
      const task = db.prepare('SELECT id, status, position FROM tasks WHERE id = ?').get(taskId) as
        | { id: number; status: string; position: number }
        | undefined;
      if (!task) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }
      const doDelete = db.transaction(() => {
        db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
        db.prepare('UPDATE tasks SET position = position - 1 WHERE status = ? AND position > ?').run(
          task.status,
          task.position,
        );
      });
      doDelete();
      res.status(200).json({ message: 'Task deleted' });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/tasks', tasksRouter);
  app.use(errorHandler);

  return app;
}

export async function createTestUserAndToken(
  db: Database.Database,
  username = 'testuser',
  email = 'test@example.com',
  password = 'password123',
): Promise<{ userId: number; token: string }> {
  const hashed = await bcrypt.hash(password, 10);
  const result = db
    .prepare('INSERT INTO users (username, email, password) VALUES (?, ?, ?)')
    .run(username, email, hashed);
  const userId = result.lastInsertRowid as number;
  const token = jwt.sign({ userId, username }, TEST_JWT_SECRET, { expiresIn: '24h' });
  return { userId, token };
}
