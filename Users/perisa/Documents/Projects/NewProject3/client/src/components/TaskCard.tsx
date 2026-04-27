import { DraggableProvidedDragHandleProps, DraggableProvidedDraggableProps } from '@hello-pangea/dnd';
import { Task } from '../types';
import styles from './TaskCard.module.css';

interface TaskCardProps {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onView: (task: Task) => void;
  isDragging: boolean;
  draggableProps: DraggableProvidedDraggableProps;
  dragHandleProps: DraggableProvidedDragHandleProps | null | undefined;
  innerRef: (element: HTMLElement | null) => void;
}

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '…';
}

export default function TaskCard({
  task,
  onEdit,
  onDelete,
  onView,
  isDragging,
  draggableProps,
  dragHandleProps,
  innerRef,
}: TaskCardProps) {
  return (
    <div
      ref={innerRef}
      {...draggableProps}
      className={`${styles.card} ${isDragging ? styles.dragging : ''}`}
    >
      {/* Drag handle — entire top section */}
      <div
        {...dragHandleProps}
        className={styles.dragHandle}
        aria-label="Drag to reorder"
      >
        <span className={styles.dragIcon}>⠿</span>
      </div>

      {/* Card body — click to view */}
      <div
        className={styles.body}
        onClick={() => onView(task)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onView(task)}
        aria-label={`View task: ${task.title}`}
      >
        <h3 className={styles.title}>{truncate(task.title, 100)}</h3>
        {task.description && (
          <p className={styles.description}>{truncate(task.description, 80)}</p>
        )}
        <div className={styles.meta}>
          <span className={styles.creator}>👤 {task.creator_username}</span>
        </div>
      </div>

      {/* Action buttons */}
      <div className={styles.actions}>
        <button
          className={styles.editBtn}
          onClick={(e) => {
            e.stopPropagation();
            onEdit(task);
          }}
          aria-label={`Edit task: ${task.title}`}
          title="Edit"
        >
          ✏️
        </button>
        <button
          className={styles.deleteBtn}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(task);
          }}
          aria-label={`Delete task: ${task.title}`}
          title="Delete"
        >
          🗑️
        </button>
      </div>
    </div>
  );
}
