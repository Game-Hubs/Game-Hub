// Electron main process for Game - Hub Voice Changer (BETA)
const { app, BrowserWindow, shell, ipcMain, systemPreferences, session } = require('electron');
const path = require('path');

let mainWindow = null;
const OPEN_DEVTOOLS = process.env.VOICE_DEVTOOLS === '1' || !app.isPackaged;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1000,
        height: 800,
        minWidth: 720,
        minHeight: 600,
        title: 'Game - Hub Voice Changer (BETA)',
        backgroundColor: '#0a0e1a',
        icon: path.join(__dirname, 'logo.webp'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
        },
        autoHideMenuBar: true
    });

    mainWindow.loadFile('renderer.html');
    if (OPEN_DEVTOOLS) mainWindow.webContents.openDevTools({ mode: 'detach' });

    // External links open in default browser, not inside the app
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });

    // Block in-app navigation away from renderer.html
    mainWindow.webContents.on('will-navigate', (e, url) => {
        if (!url.startsWith('file://')) {
            e.preventDefault();
            shell.openExternal(url);
        }
    });
}

// On macOS, mic access requires explicit prompt
async function ensureMicPermission() {
    if (process.platform !== 'darwin') return true;
    try {
        const status = systemPreferences.getMediaAccessStatus('microphone');
        if (status === 'granted') return true;
        return await systemPreferences.askForMediaAccess('microphone');
    } catch { return true; }
}

ipcMain.handle('mic-permission', async () => ensureMicPermission());

ipcMain.handle('open-external', async (_e, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        await shell.openExternal(url);
        return true;
    }
    return false;
});

app.whenReady().then(() => {
    // Grant microphone (and audioCapture) permission automatically — without this,
    // Chromium in Electron blocks getUserMedia by default and Start Mic silently fails.
    session.defaultSession.setPermissionRequestHandler((wc, permission, callback) => {
        if (permission === 'media' || permission === 'microphone' || permission === 'audioCapture') {
            return callback(true);
        }
        callback(false);
    });
    session.defaultSession.setPermissionCheckHandler((wc, permission) => {
        if (permission === 'media' || permission === 'microphone' || permission === 'audioCapture') return true;
        return false;
    });

    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
