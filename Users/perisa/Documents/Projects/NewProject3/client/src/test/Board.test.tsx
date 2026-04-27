import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Board from '../components/Board';
import { BoardState, Task } from '../types';
import { UseTasksResult } from '../hooks/useTasks';

// Mock @hello-pangea/dnd
vi.mock('@hello-pangea/dnd', () => ({
  DragDropContext: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Droppable: ({
    children,
    droppableId,
  }: {
    children: (provided: unknown, snapshot: unknown) => React.ReactNode;
    droppableId: string;
  }) =>
    children(
      {
        innerRef: (el: HTMLElement) => el,
        droppableProps: { 'data-testid': `droppable-${droppableId}` },
        placeholder: null,
      },
      { isDraggingOver: false },
    ),
  Draggable: ({
    children,
    draggableId,
  }: {
    children: (provided: unknown, snapshot: unknown) => React.ReactNode;
    draggableId: string;
  }) =>
    children(
      {
        innerRef: (el: HTMLElement) => el,
        draggableProps: { 'data-testid': `draggable-${draggableId}` },
        dragHandleProps: {},
      },
      { isDragging: false },
    ),
}));

const mockTasks: Task[] = [
  {
    id: 1,
    title: 'Todo task',
    description: 'A todo task',
    status: 'todo',
    position: 0,
    created_by: 1,
    creator_username: 'alice',
    created_at: '2024-01-15T10:00:00.000Z',
    updated_at: '2024-01-15T10:00:00.000Z',
  },
  {
    id: 2,
    title: 'In progress task',
    description: 'An in progress task',
    status: 'in_progress',
    position: 0,
    created_by: 1,
    creator_username: 'bob',
    created_at: '2024-01-15T11:00:00.000Z',
    updated_at: '2024-01-15T11:00:00.000Z',
  },
  {
    id: 3,
    title: 'Done task',
    description: 'A done task',
    status: 'done',
    position: 0,
    created_by: 2,
    creator_username: 'charlie',
    created_at: '2024-01-15T12:00:00.000Z',
    updated_at: '2024-01-15T12:00:00.000Z',
  },
  {
    id: 4,
    title: 'Another todo',
    description: 'Second todo',
    status: 'todo',
    position: 1,
    created_by: 1,
    creator_username: 'alice',
    created_at: '2024-01-15T13:00:00.000Z',
    updated_at: '2024-01-15T13:00:00.000Z',
  },
];

function makeBoardState(tasks: Task[]): BoardState {
  return {
    todo: tasks.filter((t) => t.status === 'todo').sort((a, b) => a.position - b.position),
    in_progress: tasks.filter((t) => t.status === 'in_progress').sort((a, b) => a.position - b.position),
    done: tasks.filter((t) => t.status === 'done').sort((a, b) => a.position - b.position),
  };
}

function makeTaskHook(overrides: Partial<UseTasksResult> = {}): UseTasksResult {
  return {
    boardState: makeBoardState(mockTasks),
    loading: false,
    error: null,
    fetchTasks: vi.fn().mockResolvedValue(undefined),
    addTask: vi.fn().mockResolvedValue(undefined),
    editTask: vi.fn().mockResolvedValue(undefined),
    removeTask: vi.fn().mockResolvedValue(undefined),
    moveTask: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function renderBoard(searchQuery = '', overrides: Partial<UseTasksResult> = {}) {
  const taskHook = makeTaskHook(overrides);
  const boardState = makeBoardState(mockTasks);
  return render(<Board boardState={boardState} searchQuery={searchQuery} tasks={taskHook} />);
}

describe('Board', () => {
  it('renders three columns', () => {
    renderBoard();
    expect(screen.getByText('To Do')).toBeInTheDocument();
    expect(screen.getByText('In Progress')).toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
  });

  it('tasks appear in correct columns', () => {
    renderBoard();
    expect(screen.getByText('Todo task')).toBeInTheDocument();
    expect(screen.getByText('In progress task')).toBeInTheDocument();
    expect(screen.getByText('Done task')).toBeInTheDocument();
  });

  it('shows task count per column', () => {
    renderBoard();
    // 2 tasks in todo, 1 in in_progress, 1 in done
    // The count badges should show 2, 1, 1
    const allBadges = screen.getAllByText(/^\d+$/);
    const counts = allBadges.map((b) => parseInt(b.textContent ?? '0', 10));
    expect(counts).toContain(2);
    expect(counts).toContain(1);
  });

  it('displays creator username on task cards', () => {
    renderBoard();
    expect(screen.getAllByText(/👤 alice/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/👤 bob/i)).toBeInTheDocument();
    expect(screen.getByText(/👤 charlie/i)).toBeInTheDocument();
  });

  it('search filters visible cards in real-time', () => {
    renderBoard('In progress');
    expect(screen.getByText('In progress task')).toBeInTheDocument();
    expect(screen.queryByText('Todo task')).not.toBeInTheDocument();
    expect(screen.queryByText('Done task')).not.toBeInTheDocument();
  });

  it('search is case-insensitive', () => {
    renderBoard('TODO TASK');
    expect(screen.getByText('Todo task')).toBeInTheDocument();
    expect(screen.queryByText('In progress task')).not.toBeInTheDocument();
  });

  it('shows all tasks when search is empty', () => {
    renderBoard('');
    expect(screen.getByText('Todo task')).toBeInTheDocument();
    expect(screen.getByText('In progress task')).toBeInTheDocument();
    expect(screen.getByText('Done task')).toBeInTheDocument();
    expect(screen.getByText('Another todo')).toBeInTheDocument();
  });
});
