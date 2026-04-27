import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  getAllTasks,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
} from '../controllers/taskController';

const router = Router();

// All task routes require authentication
router.use(authenticate);

const taskBodyValidation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required')
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('description')
    .optional()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),
];

const moveValidation = [
  param('id').isInt({ min: 1 }).withMessage('Task ID must be a positive integer'),
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['todo', 'in_progress', 'done'])
    .withMessage('Status must be one of: todo, in_progress, done'),
  body('position')
    .notEmpty()
    .withMessage('Position is required')
    .isInt({ min: 0 })
    .withMessage('Position must be a non-negative integer'),
];

router.get('/', getAllTasks);
router.post('/', taskBodyValidation, validate, createTask);
router.put('/:id', taskBodyValidation, validate, updateTask);
router.patch('/:id/move', moveValidation, validate, moveTask);
router.delete('/:id', deleteTask);

export default router;
