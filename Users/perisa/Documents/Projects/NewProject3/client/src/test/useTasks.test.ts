import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTasks } from '../hooks/useTasks';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';


describe('useTasks', () => {
  describe('fetchTasks', () => {
    it('fetches and groups tasks correctly', async () => {
      const { result } = renderHook(() => useTasks());

      await act(async () => {
        await result.current.fetchTasks();
      });

      expect(result.current.boardState.todo).toHaveLength(1);
      expect(result.current.boardState.in_progress).toHaveLength(1);
      expect(result.current.boardState.done).toHaveLength(1);
      expect(result.current.boardState.todo[0].title).toBe('First task');
    });

    it('sets loading to false after fetch completes', async () => {
      const { result } = renderHook(() => useTasks());

      await act(async () => {
        await result.current.fetchTasks();
      });

      expect(result.current.loading).toBe(false);
    });

    it('sets error on fetch failure', async () => {
      server.use(
        http.get('/api/tasks', () => {
          return HttpResponse.error();
        }),
      );

      const { result } = renderHook(() => useTasks());

      await act(async () => {
        await result.current.fetchTasks();
      });

      expect(result.current.error).toBeTruthy();
    });
  });

  describe('addTask', () => {
    it('inserts new task into todo column', async () => {
      const { result } = renderHook(() => useTasks());

      await act(async () => {
        await result.current.fetchTasks();
      });

      const initialTodoCount = result.current.boardState.todo.length;

      await act(async () => {
        await result.current.addTask({ title: 'New task', description: 'New desc' });
      });

      expect(result.current.boardState.todo).toHaveLength(initialTodoCount + 1);
      const addedTask = result.current.boardState.todo.find((t) => t.id === 99);
      expect(addedTask?.title).toBe('New task');
    });
  });

  describe('editTask', () => {
    it('patches the matching task in state', async () => {
      const { result } = renderHook(() => useTasks());

      await act(async () => {
        await result.current.fetchTasks();
      });

      await act(async () => {
        await result.current.editTask(1, { title: 'Updated title', description: 'Updated desc' });
      });

      // The mock returns the task with updated title
      const task = result.current.boardState.todo.find((t) => t.id === 1);
      expect(task?.title).toBe('Updated title');
    });
  });

  describe('removeTask', () => {
    it('removes task from column', async () => {
      const { result } = renderHook(() => useTasks());

      await act(async () => {
        await result.current.fetchTasks();
      });

      expect(result.current.boardState.todo.some((t) => t.id === 1)).toBe(true);

      await act(async () => {
        await result.current.removeTask(1);
      });

      expect(result.current.boardState.todo.some((t) => t.id === 1)).toBe(false);
    });
  });

  describe('moveTask', () => {
    it('optimistically updates task status', async () => {
      const { result } = renderHook(() => useTasks());

      await act(async () => {
        await result.current.fetchTasks();
      });

      await act(async () => {
        await result.current.moveTask(1, 'in_progress', 0);
      });

      // After reconciliation, task should be in in_progress
      const inProgressTask = result.current.boardState.in_progress.find((t) => t.id === 1);
      expect(inProgressTask).toBeDefined();
    });

    it('rolls back state on API failure', async () => {
      server.use(
        http.patch('/api/tasks/:id/move', () => {
          return HttpResponse.json({ error: 'Server error' }, { status: 500 });
        }),
      );

      const { result } = renderHook(() => useTasks());

      await act(async () => {
        await result.current.fetchTasks();
      });

      try {
        await act(async () => {
          await result.current.moveTask(1, 'in_progress', 0);
        });
      } catch {
        // Expected to throw
      }

      // State should be rolled back
      expect(result.current.boardState.todo.some((t) => t.id === 1)).toBe(true);
    });
  });
});
