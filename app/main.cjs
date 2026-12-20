// Electron shell for the Windows app. It only opens a window and serves the built game (app/www)
// through a private bolt:// address, so the game code is exactly the same as on the web.
const { app, BrowserWindow, protocol, net, Menu } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// Saves live in %APPDATA%\BoltAndByte (the game keeps them in the browser storage of this folder).
app.setPath('userData', path.join(app.getPath('appData'), 'BoltAndByte'));

protocol.registerSchemesAsPrivileged([
  { scheme: 'bolt', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

const root = path.join(__dirname, 'www');

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    backgroundColor: '#14110e',
    title: 'Bolt & Byte',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true },
  });
  Menu.setApplicationMenu(null);
  // F11 = fullscreen, Ctrl+Shift+I = developer tools (for bug reports).
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') win.setFullScreen(!win.isFullScreen());
    if (input.control && input.shift && input.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
  win.loadURL('bolt://game/index.html');
}

app.whenReady().then(() => {
  protocol.handle('bolt', (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname);
    const file = path.normalize(path.join(root, rel === '/' ? 'index.html' : rel));
    if (!file.startsWith(root)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
});

app.on('window-all-closed', () => app.quit());
