import { Request, Response, NextFunction } from 'express';
import { NODE_ENV } from '../config';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  console.error('[Error]', err.message);
  if (NODE_ENV !== 'production') {
    console.error(err.stack);
  }

  res.status(500).json({ error: 'Internal server error' });
}
