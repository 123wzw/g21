/**
 * local server entry file, for local development
 */
import http from 'http';
import app from './app.js';
import { WebSocketVideoServer } from './websocket/server.js';

/**
 * start server with port
 */
const PORT = process.env.PORT || 3001;

const server = http.createServer(app);

const wsServer = new WebSocketVideoServer();

async function startServers() {
  server.listen(PORT, () => {
    console.log(`Server ready on port ${PORT}`);
  });

  try {
    await wsServer.attach(server);
    console.log('WebSocket video server ready on path /ws');
  } catch (e) {
    console.error('Failed to start WebSocket server:', e);
  }
}

startServers();

/**
 * close server
 */
process.on('SIGTERM', async () => {
  console.log('SIGTERM signal received');
  server.close(() => {
    console.log('Server closed');
  });
  await wsServer.stop();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT signal received');
  server.close(() => {
    console.log('Server closed');
  });
  await wsServer.stop();
  process.exit(0);
});

export default app;
