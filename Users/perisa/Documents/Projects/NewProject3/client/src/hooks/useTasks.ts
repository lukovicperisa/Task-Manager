import { useState, useCallback } from 'react';
import { Task, BoardState, TaskStatus } from '../types';
import * as api from '../api';

function groupTasksByStatus(tasks: Task[]): BoardState {
  const board: BoardState = { todo: [], in_progress: [], done: [] };
  for (const task of tasks) {
    board[task.status].push(task);
  }
  board.todo.sort((a, b) => a.position - b.position);
  board.in_progress.sort((a, b) => a.position - b.position);
  board.done.sort((a, b) => a.position - b.position);
  return board;
}

export interface UseTasksResult {
  boardState: BoardState;
  loading: boolean;
  error: string | null;
  fetchTasks: () => Promise<void>;
  addTask: (data: { title: string; description?: string }) => Promise<void>;
  editTask: (id: number, data: { title: string; description?: string }) => Promise<void>;
  removeTask: (id: number) => Promise<void>;
  moveTask: (id: number, destStatus: TaskStatus, destPosition: number) => Promise<void>;
}

export function useTasks(): UseTasksResult {
  const [boardState, setBoardState] = useState<BoardState>({
    todo: [],
    in_progress: [],
    done: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { tasks } = await api.getTasks();
      setBoardState(groupTasksByStatus(tasks));
    } catch {
      setError('Failed to load tasks. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const addTask = useCallback(async (data: { title: string; description?: string }) => {
    const { task } = await api.createTask(data);
    setBoardState((prev) => ({
      ...prev,
      todo: [...prev.todo, task].sort((a, b) => a.position - b.position),
    }));
  }, []);

  const editTask = useCallback(
    async (id: number, data: { title: string; description?: string }) => {
      const { task } = await api.updateTask(id, data);
      setBoardState((prev) => {
        const column = task.status;
        return {
          ...prev,
          [column]: prev[column].map((t) => (t.id === id ? task : t)),
        };
      });
    },
    [],
  );

  const removeTask = useCallback(async (id: number) => {
    // Find which column the task is in
    setBoardState((prev) => {
      const allTasks = [...prev.todo, ...prev.in_progress, ...prev.done];
      const task = allTasks.find((t) => t.id === id);
      if (!task) return prev;
      return {
        ...prev,
        [task.status]: prev[task.status].filter((t) => t.id !== id),
      };
    });
    await api.deleteTask(id);
  }, []);

  const moveTask = useCallback(
    async (id: number, destStatus: TaskStatus, destPosition: number) => {
      // Save previous state for rollback
      let previousState: BoardState | null = null;

      setBoardState((prev) => {
        previousState = prev;

        // Find the task across all columns
        const allTasks = [...prev.todo, ...prev.in_progress, ...prev.done];
        const task = allTasks.find((t) => t.id === id);
        if (!task) return prev;

        const srcStatus = task.status;

        // Remove from source column
        const srcColumn = prev[srcStatus].filter((t) => t.id !== id);
        // Reindex source
        const reindexedSrc = srcColumn.map((t, i) => ({ ...t, position: i }));

        // Insert into destination
        let destColumn =
          srcStatus === destStatus
            ? reindexedSrc
            : prev[destStatus].map((t) => ({ ...t }));

        const clampedPos = Math.max(0, Math.min(destPosition, destColumn.length));
        destColumn.splice(clampedPos, 0, {
          ...task,
          status: destStatus,
          position: clampedPos,
        });
        const reindexedDest = destColumn.map((t, i) => ({ ...t, position: i }));

        if (srcStatus === destStatus) {
          return { ...prev, [srcStatus]: reindexedDest };
        }

        return {
          ...prev,
          [srcStatus]: reindexedSrc,
          [destStatus]: reindexedDest,
        };
      });

      try {
        const { tasks: updatedTasks } = await api.moveTask(id, {
          status: destStatus,
          position: destPosition,
        });

        // Reconcile server positions
        setBoardState((prev) => {
          const newState = {
            todo: [...prev.todo],
            in_progress: [...prev.in_progress],
            done: [...prev.done],
          };

          for (const update of updatedTasks) {
            const status = update.status;
            const idx = newState[status].findIndex((t) => t.id === update.id);
            if (idx !== -1) {
              newState[status][idx] = { ...newState[status][idx], position: update.position };
            }
          }

          newState.todo.sort((a, b) => a.position - b.position);
          newState.in_progress.sort((a, b) => a.position - b.position);
          newState.done.sort((a, b) => a.position - b.position);

          return newState;
        });
      } catch {
        // Rollback on failure
        if (previousState) {
          setBoardState(previousState);
        }
        setError('Failed to move task. Please try again.');
        throw new Error('Move failed');
      }
    },
    [],
  );

  return {
    boardState,
    loading,
    error,
    fetchTasks,
    addTask,
    editTask,
    removeTask,
    moveTask,
  };
}
