/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, net, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const ICON_PATH = path.join(__dirname, '..', 'build', 'icon.png');
const STATE_FILE = () => path.join(app.getPath('userData'), 'window-state.json');

// Register a fixed, secure custom origin so localStorage and crypto.randomUUID()
// persist reliably across app restarts without opening any local TCP port.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'ceneboard',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

function loadWindowState() {
  try {
    const raw = JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8'));
    if (raw && typeof raw.width === 'number' && typeof raw.height === 'number') {
      return {
        width: Math.max(900, Math.min(3840, raw.width)),
        height: Math.max(620, Math.min(2160, raw.height)),
        maximized: Boolean(raw.maximized),
      };
    }
  } catch {
    /* use defaults */
  }
  return { width: 1400, height: 900, maximized: false };
}

function saveWindowState(win) {
  try {
    const maximized = win.isMaximized();
    const bounds = maximized ? win.getNormalBounds() : win.getBounds();
    fs.writeFileSync(
      STATE_FILE(),
      JSON.stringify({ width: bounds.width, height: bounds.height, maximized }),
      'utf8'
    );
  } catch {
    /* ignore persistence failures */
  }
}

let mainWindow = null;

function createWindow() {
  const state = loadWindowState();
  const win = new BrowserWindow({
    width: state.width,
    height: state.height,
    minWidth: 900,
    minHeight: 620,
    title: 'CeneBOARD',
    backgroundColor: '#050506',
    autoHideMenuBar: true,
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (state.maximized) win.maximize();

  // Open external http/https links (e.g. URL custom fields) in the user's default browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        shell.openExternal(url);
      }
    } catch {
      /* ignore invalid URLs */
    }
    return { action: 'deny' };
  });

  win.on('close', () => saveWindowState(win));
  win.on('closed', () => {
    mainWindow = null;
  });

  win.loadURL('ceneboard://app/index.html');
  mainWindow = win;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    protocol.handle('ceneboard', (request) => {
      const url = new URL(request.url);
      const reqPath = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
      const resolved = path.resolve(DIST_DIR, reqPath);
      const safePath =
        resolved.startsWith(DIST_DIR) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()
          ? resolved
          : path.join(DIST_DIR, 'index.html');
      return net.fetch(pathToFileURL(safePath).toString());
    });

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
