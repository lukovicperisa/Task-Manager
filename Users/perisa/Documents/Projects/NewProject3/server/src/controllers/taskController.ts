import { Request, Response, NextFunction } from 'express';
import db from '../db/connection';
import { Task, TaskStatus } from '../types';

const TASK_WITH_CREATOR = `
  SELECT t.*, u.username AS creator_username
  FROM tasks t
  JOIN users u ON t.created_by = u.id
`;

const getAllTasksStmt = db.prepare(`
  ${TASK_WITH_CREATOR}
  ORDER BY t.status, t.position ASC
`);

export function getAllTasks(req: Request, res: Response, next: NextFunction): void {
  try {
    const tasks = getAllTasksStmt.all() as Task[];
    res.status(200).json({ tasks });
  } catch (err) {
    next(err);
  }
}

export function createTask(req: Request, res: Response, next: NextFunction): void {
  try {
    const { title, description = '' } = req.body as {
      title: string;
      description?: string;
    };
    const userId = req.user!.userId;

    // Get next position in todo column
    const maxRow = db
      .prepare("SELECT COALESCE(MAX(position) + 1, 0) AS next_pos FROM tasks WHERE status = 'todo'")
      .get() as { next_pos: number };

    const nextPosition = maxRow.next_pos;

    const result = db
      .prepare(
        "INSERT INTO tasks (title, description, status, position, created_by) VALUES (?, ?, 'todo', ?, ?)",
      )
      .run(title.trim(), description ?? '', nextPosition, userId);

    const newTaskId = result.lastInsertRowid as number;
    const task = db
      .prepare(`${TASK_WITH_CREATOR} WHERE t.id = ?`)
      .get(newTaskId) as Task;

    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
}

export function updateTask(req: Request, res: Response, next: NextFunction): void {
  try {
    const taskId = parseInt(req.params.id, 10);
    const { title, description } = req.body as {
      title: string;
      description?: string;
    };

    const existing = db
      .prepare('SELECT id FROM tasks WHERE id = ?')
      .get(taskId) as { id: number } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    db.prepare(
      "UPDATE tasks SET title = ?, description = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(title.trim(), description ?? '', taskId);

    const task = db
      .prepare(`${TASK_WITH_CREATOR} WHERE t.id = ?`)
      .get(taskId) as Task;

    res.status(200).json({ task });
  } catch (err) {
    next(err);
  }
}

interface MoveResult {
  id: number;
  status: TaskStatus;
  position: number;
}

export function moveTask(req: Request, res: Response, next: NextFunction): void {
  try {
    const taskId = parseInt(req.params.id, 10);
    const { status: destStatus, position: destPosition } = req.body as {
      status: TaskStatus;
      position: number;
    };

    const task = db
      .prepare('SELECT id, status, position FROM tasks WHERE id = ?')
      .get(taskId) as { id: number; status: TaskStatus; position: number } | undefined;

    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    const affectedStatuses = new Set<TaskStatus>([task.status, destStatus]);

    const doMove = db.transaction(() => {
      const srcStatus = task.status;
      const srcPosition = task.position;

      // Step 1: Remove task from source column (shift positions down)
      db.prepare(
        'UPDATE tasks SET position = position - 1 WHERE status = ? AND position > ? AND id != ?',
      ).run(srcStatus, srcPosition, taskId);

      // Step 2: If moving to same column, adjust destination index
      let adjustedDestPos = destPosition;
      if (srcStatus === destStatus && destPosition > srcPosition) {
        adjustedDestPos = destPosition - 1;
      }

      // Step 3: Make room in destination column (shift positions up)
      if (srcStatus !== destStatus || destPosition !== srcPosition) {
        db.prepare(
          'UPDATE tasks SET position = position + 1 WHERE status = ? AND position >= ? AND id != ?',
        ).run(destStatus, adjustedDestPos, taskId);
      }

      // Step 4: Update the task itself
      db.prepare(
        "UPDATE tasks SET status = ?, position = ?, updated_at = datetime('now') WHERE id = ?",
      ).run(destStatus, adjustedDestPos, taskId);
    });

    doMove();

    // Return affected tasks from all impacted columns
    const updatedTasks: MoveResult[] = [];
    for (const status of affectedStatuses) {
      const rows = db
        .prepare('SELECT id, status, position FROM tasks WHERE status = ? ORDER BY position ASC')
        .all(status) as MoveResult[];
      updatedTasks.push(...rows);
    }

    res.status(200).json({ tasks: updatedTasks });
  } catch (err) {
    next(err);
  }
}

export function deleteTask(req: Request, res: Response, next: NextFunction): void {
  try {
    const taskId = parseInt(req.params.id, 10);

    const task = db
      .prepare('SELECT id, status, position FROM tasks WHERE id = ?')
      .get(taskId) as { id: number; status: TaskStatus; position: number } | undefined;

    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }

    const doDelete = db.transaction(() => {
      // Delete the task
      db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);

      // Reindex remaining tasks in the same column
      db.prepare(
        'UPDATE tasks SET position = position - 1 WHERE status = ? AND position > ?',
      ).run(task.status, task.position);
    });

    doDelete();

    res.status(200).json({ message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
}
