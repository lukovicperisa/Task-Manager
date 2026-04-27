import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import db from '../db/connection';
import { JWT_SECRET } from '../config';
import { User } from '../types';

const BCRYPT_ROUNDS = 10;

interface UserRow extends User {
  password: string;
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { username, email, password } = req.body as {
      username: string;
      email: string;
      password: string;
    };

    // Check for duplicate email
    const existing = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(email.toLowerCase().trim()) as { id: number } | undefined;

    if (existing) {
      res.status(400).json({
        errors: [{ field: 'email', message: 'Email is already registered' }],
      });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const result = db
      .prepare(
        'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
      )
      .run(username.trim(), email.toLowerCase().trim(), hashedPassword);

    const userId = result.lastInsertRowid as number;
    const user = db
      .prepare('SELECT id, username, email, created_at FROM users WHERE id = ?')
      .get(userId) as User;

    const token = jwt.sign(
      { userId: user.id, username: user.username },
      JWT_SECRET,
      { expiresIn: '24h' },
    );

    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };

    const user = db
      .prepare('SELECT id, username, email, password, created_at FROM users WHERE email = ?')
      .get(email.toLowerCase().trim()) as UserRow | undefined;

    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const passwordMatch = await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = jwt.sign(
      { userId: user.id, username: user.username },
      JWT_SECRET,
      { expiresIn: '24h' },
    );

    const { password: _password, ...safeUser } = user;

    res.status(200).json({ token, user: safeUser });
  } catch (err) {
    next(err);
  }
}
