import { Droppable, Draggable } from '@hello-pangea/dnd';
import { Task, TaskStatus } from '../types';
import TaskCard from './TaskCard';
import styles from './Column.module.css';

interface ColumnProps {
  id: TaskStatus;
  title: string;
  tasks: Task[];
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onView: (task: Task) => void;
  onAddTask: () => void;
}

const COLUMN_COLORS: Record<TaskStatus, string> = {
  todo: 'var(--color-todo)',
  in_progress: 'var(--color-in-progress)',
  done: 'var(--color-done)',
};

export default function Column({ id, title, tasks, onEdit, onDelete, onView, onAddTask }: ColumnProps) {
  const accentColor = COLUMN_COLORS[id];

  return (
    <div className={styles.column}>
      <div className={styles.header} style={{ borderTopColor: accentColor }}>
        <div className={styles.titleRow}>
          <h2 className={styles.title}>{title}</h2>
          <span className={styles.count} style={{ backgroundColor: accentColor }}>
            {tasks.length}
          </span>
        </div>
        {id === 'todo' && (
          <button
            className={styles.addBtn}
            onClick={onAddTask}
            aria-label="Add new task"
            title="Add task"
          >
            + Add Task
          </button>
        )}
      </div>

      <Droppable droppableId={id}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`${styles.taskList} ${snapshot.isDraggingOver ? styles.dragOver : ''}`}
          >
            {tasks.map((task, index) => (
              <Draggable key={task.id} draggableId={String(task.id)} index={index}>
                {(draggableProvided, draggableSnapshot) => (
                  <TaskCard
                    task={task}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onView={onView}
                    isDragging={draggableSnapshot.isDragging}
                    draggableProps={draggableProvided.draggableProps}
                    dragHandleProps={draggableProvided.dragHandleProps}
                    innerRef={draggableProvided.innerRef}
                  />
                )}
              </Draggable>
            ))}
            {provided.placeholder}

            {tasks.length === 0 && !snapshot.isDraggingOver && (
              <div className={styles.emptyState}>
                <span>No tasks yet</span>
                {id === 'todo' && (
                  <button className={styles.emptyAddBtn} onClick={onAddTask}>
                    + Add first task
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </Droppable>
    </div>
  );
}
