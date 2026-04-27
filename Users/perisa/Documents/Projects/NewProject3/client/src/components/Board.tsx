import { useState, useCallback } from 'react';
import { DragDropContext, DropResult } from '@hello-pangea/dnd';
import { Task, TaskStatus, BoardState } from '../types';
import { UseTasksResult } from '../hooks/useTasks';
import Column from './Column';
import TaskModal from './TaskModal';
import ConfirmDialog from './ConfirmDialog';
import Toast from './Toast';
import styles from './Board.module.css';

interface BoardProps {
  boardState: BoardState;
  searchQuery: string;
  tasks: UseTasksResult;
}

type ModalState =
  | { type: 'create' }
  | { type: 'edit'; task: Task }
  | { type: 'view'; task: Task }
  | null;

const COLUMN_TITLES: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

const COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'done'];

function filterTasks(tasks: Task[], query: string): Task[] {
  if (!query.trim()) return tasks;
  const lower = query.toLowerCase();
  return tasks.filter((t) => t.title.toLowerCase().includes(lower));
}

export default function Board({ boardState, searchQuery, tasks: taskHook }: BoardProps) {
  const [modal, setModal] = useState<ModalState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const handleDragEnd = useCallback(
    async (result: DropResult) => {
      const { source, destination, draggableId } = result;

      if (!destination) return;
      if (source.droppableId === destination.droppableId && source.index === destination.index) {
        return;
      }

      const taskId = parseInt(draggableId, 10);
      const destStatus = destination.droppableId as TaskStatus;
      const destPosition = destination.index;

      try {
        await taskHook.moveTask(taskId, destStatus, destPosition);
      } catch {
        showToast('Failed to move task. The board has been restored.');
      }
    },
    [taskHook, showToast],
  );

  async function handleSaveTask(data: { title: string; description: string }) {
    if (!modal) return;

    if (modal.type === 'create') {
      await taskHook.addTask(data);
    } else if (modal.type === 'edit') {
      await taskHook.editTask(modal.task.id, data);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    await taskHook.removeTask(deleteTarget.id);
    setDeleteTarget(null);
  }

  return (
    <div className={styles.boardWrapper}>
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className={styles.columns}>
          {COLUMNS.map((status) => (
            <Column
              key={status}
              id={status}
              title={COLUMN_TITLES[status]}
              tasks={filterTasks(boardState[status], searchQuery)}
              onEdit={(task) => setModal({ type: 'edit', task })}
              onDelete={(task) => setDeleteTarget(task)}
              onView={(task) => setModal({ type: 'view', task })}
              onAddTask={() => setModal({ type: 'create' })}
            />
          ))}
        </div>
      </DragDropContext>

      {modal && (
        <TaskModal
          mode={modal.type}
          task={modal.type !== 'create' ? modal.task : undefined}
          onClose={() => setModal(null)}
          onSave={handleSaveTask}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          message={`Are you sure you want to delete "${deleteTarget.title}"? This action cannot be undone.`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {toastMessage && (
        <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
      )}
    </div>
  );
}
