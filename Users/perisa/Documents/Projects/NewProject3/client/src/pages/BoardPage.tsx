import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTasks } from '../hooks/useTasks';
import Board from '../components/Board';
import SearchBar from '../components/SearchBar';
import LoadingSpinner from '../components/LoadingSpinner';
import styles from './BoardPage.module.css';

export default function BoardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const taskHook = useTasks();
  const { boardState, loading, error, fetchTasks } = taskHook;
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.appName}>📋 Kanban Board</h1>
        </div>
        <div className={styles.headerCenter}>
          <SearchBar value={searchQuery} onChange={setSearchQuery} />
        </div>
        <div className={styles.headerRight}>
          <button
            className={styles.addTaskBtn}
            onClick={() => {
              // Trigger create modal via Board — we pass setModal down via a ref mechanism
              // Instead, the Board's Column "Add Task" handles this; here we emit via a custom event
              const event = new CustomEvent('open-create-task');
              window.dispatchEvent(event);
            }}
            aria-label="Add new task"
          >
            + New Task
          </button>
          <div className={styles.userInfo}>
            <span className={styles.userAvatar} aria-hidden="true">
              {user?.username.charAt(0).toUpperCase()}
            </span>
            <span className={styles.username}>{user?.username}</span>
          </div>
          <button className={`btn btn-secondary ${styles.logoutBtn}`} onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <main className={styles.main}>
        {loading && <LoadingSpinner />}

        {!loading && error && (
          <div className={styles.errorBanner}>
            <p>{error}</p>
            <button className="btn btn-primary" onClick={fetchTasks}>
              Retry
            </button>
          </div>
        )}

        {!loading && !error && (
          <Board boardState={boardState} searchQuery={searchQuery} tasks={taskHook} />
        )}
      </main>
    </div>
  );
}
