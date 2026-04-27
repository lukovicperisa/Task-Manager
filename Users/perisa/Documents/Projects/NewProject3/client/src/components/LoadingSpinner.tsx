import styles from './LoadingSpinner.module.css';

export default function LoadingSpinner() {
  return (
    <div className={styles.container} role="status" aria-label="Loading">
      <div className={styles.spinner} aria-hidden="true" />
      <p className={styles.text}>Loading board…</p>
    </div>
  );
}
