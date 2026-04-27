import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { NODE_ENV } from './config';
import authRouter from './routes/auth';
import tasksRouter from './routes/tasks';
import { errorHandler } from './middleware/errorHandler';

const app = express();

// Security headers
app.use(helmet());

// CORS — allow Vite dev server in development
const allowedOrigins =
  NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile, curl) in development
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  }),
);

// Body parsing
app.use(express.json({ limit: '100kb' }));

// Routes
app.use('/api/auth', authRouter);
app.use('/api/tasks', tasksRouter);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Global error handler (must be last)
app.use(errorHandler);

export default app;
