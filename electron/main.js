import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGameServer } from '../server/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let gameServer = null;
let mainWindow = null;

async function startServerWithFallback(startPort = 3456) {
  const distDir = path.join(__dirname, '../dist');
  for (let p = startPort; p <= startPort + 20; p++) {
    const srv = createGameServer({ distDir, port: p });
    try {
      const boundPort = await srv.start();
      return { srv, boundPort };
    } catch (err) {
      if (err.code !== 'EADDRINUSE' || p === startPort + 20) {
        throw err;
      }
    }
  }
  throw new Error('No free port available');
}

async function createWindow() {
  const { srv, boundPort } = await startServerWithFallback(3456);
  gameServer = srv;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'Trivia Night: Last Scholar',
    backgroundColor: '#0b0c10',
    icon: path.join(__dirname, '../public/mr-d-icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false
    }
  });

  await mainWindow.loadURL(`http://localhost:${boundPort}`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('will-quit', async () => {
  if (gameServer) {
    await gameServer.stop();
    gameServer = null;
  }
});
