// Load config first (triggers dotenv)
import { PORT, NODE_ENV } from './config';

// Initialize database (triggers schema migration)
import './db/connection';

import app from './app';

app.listen(PORT, () => {
  console.log(`[server] Kanban API running on http://localhost:${PORT} (${NODE_ENV})`);
});
