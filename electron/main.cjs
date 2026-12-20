// Desktop wrapper (the Steam Deck build, #243, and the Windows and Mac builds): shows the built game (dist/) full screen.
// The game is served from app://solarbloom/ instead of file://, so its fetches (models, textures) work and the
// save in localStorage always belongs to the same origin.
// Audio on the Steam Deck (player report: "no audio, and my Bluetooth headphones act as if I'm on a phone call").
// The game's sound is game audio, never a call: label every stream the game opens that way for PipeWire/PulseAudio,
// so the Deck keeps Bluetooth headphones in their stereo music profile. (Set before Chromium's audio starts.)
process.env.PULSE_PROP = [process.env.PULSE_PROP, 'media.role=game', 'application.name=Solarbloom'].filter(Boolean).join(' ');
const { app, BrowserWindow, crashReporter, ipcMain, net, powerMonitor, protocol, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DIST = path.join(__dirname, '..', 'dist');

// The user data folder is named after this: ~/.config/Solarbloom on Linux (saves live in its saves/ folder).
app.setName('Solarbloom');

// Stability: native crashes (the GPU process, the renderer) leave a minidump in <user data>/Crashpad, kept on this
// machine only (nothing is uploaded). Started before the app is ready so it covers every process.
crashReporter.start({ uploadToServer: false });

// Stability: a small log in <user data>/logs/solarbloom.log (crashes, the renderer going away, the game's own crash
// reports). When it passes LOG_MAX it moves to solarbloom.old.log, so it never grows without end.
const LOG_MAX = 1024 * 1024;
const logFile = () => path.join(app.getPath('userData'), 'logs', 'solarbloom.log');
function log(line) {
  try {
    const file = logFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try {
      if (fs.statSync(file).size > LOG_MAX) fs.renameSync(file, file.replace(/\.log$/, '.old.log'));
    } catch {
      /* no log yet */
    }
    fs.appendFileSync(file, `${new Date().toISOString()} ${String(line).slice(0, 20000)}\n`, 'utf8');
  } catch {
    /* a log that can't be written must never stop the game */
  }
}
process.on('uncaughtException', (err) => log(`main: uncaught ${err && err.stack ? err.stack : err}`));
process.on('unhandledRejection', (err) => log(`main: unhandled ${err && err.stack ? err.stack : err}`));
app.on('child-process-gone', (_e, d) => log(`child process gone: ${d.type} ${d.reason} (exit ${d.exitCode})`));
// the game's own crash reports (src/app/Crash.ts writeReport)
ipcMain.on('sb:log', (_e, line) => log(`game: ${String(line)}`));

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// Saves: one file per key in <user data>/saves, written to a temporary file and renamed so a crash or a
// suspend mid-write never leaves half a save.
const savesDir = () => path.join(app.getPath('userData'), 'saves');
const saveFile = (key) => path.join(savesDir(), `${key.replace(/[^a-zA-Z0-9._-]/g, '_')}.sav`);
ipcMain.on('sb:deck', (e) => {
  e.returnValue = process.env.SteamDeck === '1' || process.argv.includes('--deck');
});
ipcMain.on('sb:save-get', (e, key) => {
  try {
    e.returnValue = fs.readFileSync(saveFile(key), 'utf8');
  } catch {
    e.returnValue = null;
  }
});
ipcMain.on('sb:save-set', (e, key, value) => {
  try {
    fs.mkdirSync(savesDir(), { recursive: true });
    const file = saveFile(key);
    fs.writeFileSync(`${file}.tmp`, value, 'utf8');
    fs.renameSync(`${file}.tmp`, file);
    e.returnValue = '';
  } catch (err) {
    e.returnValue = String(err && err.message ? err.message : err);
  }
});
ipcMain.on('sb:quit', () => app.quit());

// The version this build was released as (the release workflow stamps package.json with it).
ipcMain.on('sb:version', (e) => {
  e.returnValue = app.getVersion();
});

/**
 * In-game updates: on launch the game quietly checks the GitHub releases for a newer build, downloads it in the
 * background and tells the game when it is ready. It installs when the player chooses "Restart to update", or on
 * its own the next time the game closes. Offline, or anything going wrong, simply means no update this time: the
 * game is never held up by it. Which builds update themselves:
 * - Linux: a packaged AppImage (it replaces the file in place, ~/Applications/Solarbloom.AppImage, so the Steam
 *   shortcut keeps working).
 * - Windows: the installed game (the release is an installer; the update runs it silently).
 * - Mac: only a build signed with a Developer ID. macOS refuses to swap in an update for an app signed ad hoc, so
 *   the release workflow marks signed builds with "selfUpdate" in package.json and the others never try.
 */
function selfUpdates() {
  if (!app.isPackaged || process.argv.includes('--no-update')) return false;
  if (process.platform === 'linux') return !!process.env.APPIMAGE;
  if (process.platform === 'win32') return true;
  if (process.platform === 'darwin') return require('../package.json').selfUpdate === true;
  return false;
}
let updater;
let updateReady;
function startUpdates(win) {
  if (!selfUpdates()) return;
  try {
    updater = require('electron-updater').autoUpdater;
  } catch {
    return;
  }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.allowPrerelease = false;
  updater.logger = null;
  updater.on('update-downloaded', (info) => {
    updateReady = info.version;
    if (!win.isDestroyed()) win.webContents.send('sb:update', updateReady);
  });
  updater.on('error', () => {
    /* offline or no release yet: try again next launch */
  });
  // a few seconds after launch, so the check never competes with loading the game
  setTimeout(() => updater.checkForUpdates().catch(() => {}), 8000);
}
// a page that loads later (the title after a reload) asks whether an update is already waiting
ipcMain.on('sb:update-ready', (e) => {
  e.returnValue = updateReady ?? null;
});
ipcMain.on('sb:update-restart', () => {
  if (updater && updateReady) updater.quitAndInstall(true, true);
});
ipcMain.on('sb:save-remove', (e, key) => {
  try {
    fs.rmSync(saveFile(key), { force: true });
  } catch {
    /* nothing to remove */
  }
  e.returnValue = null;
});

app.whenReady().then(() => {
  // The game never uses a microphone or a camera: refuse any request outright, so nothing can open the headset's
  // microphone (which is what switches Bluetooth headphones into call mode).
  const ses = session.defaultSession;
  const capture = (permission) => permission === 'media' || permission === 'audioCapture' || permission === 'videoCapture';
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(!capture(permission))); // pointer lock and full screen still work
  ses.setPermissionCheckHandler((_wc, permission) => !capture(permission));
  // Photo mode's "Save as a file" (#photo-2): pictures go straight into Pictures/Solarbloom. Without this the
  // download opens a file dialog, which a controller can't work in Gaming Mode. A name already taken gets a number.
  ses.on('will-download', (_event, item) => {
    try {
      const dir = path.join(app.getPath('pictures'), 'Solarbloom');
      fs.mkdirSync(dir, { recursive: true });
      const { name, ext } = path.parse(path.basename(item.getFilename()) || 'solarbloom.png');
      let file = path.join(dir, name + ext);
      for (let n = 2; fs.existsSync(file) && n < 1000; n++) file = path.join(dir, `${name}-${n}${ext}`);
      item.setSavePath(file);
    } catch {
      /* the default (a dialog) is better than no picture */
    }
  });
  protocol.handle('app', (request) => {
    const { pathname } = new URL(request.url);
    const file = path.normalize(path.join(DIST, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
    // Never serve anything outside dist/.
    if (file !== DIST && !file.startsWith(DIST + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  const win = new BrowserWindow({
    width: 1280,
    height: 800, // the Steam Deck's screen
    fullscreen: !process.argv.includes('--windowed'),
    autoHideMenuBar: true,
    backgroundColor: '#0e2224',
    // sound starts without a key or mouse press (on the Deck the controller is the only input)
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs'), autoplayPolicy: 'no-user-gesture-required' },
  });
  win.setMenuBarVisibility(false);
  // The game opens no other pages: block new windows and navigation away from it.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://solarbloom/')) e.preventDefault();
  });
  win.loadURL('app://solarbloom/');
  log(`start ${app.getVersion()} ${process.platform}`);
  // Stability: if the game's page dies (out of memory, a GPU crash), say so in the log and bring the title back.
  // The save is the last one the game wrote (autosave, or the crash card's). Twice inside a minute stops trying,
  // so a page that dies on load can't loop: the window then shows a plain note.
  let gone = [];
  win.webContents.on('render-process-gone', (_e, d) => {
    log(`renderer gone: ${d.reason} (exit ${d.exitCode})`);
    if (d.reason === 'clean-exit' || win.isDestroyed()) return;
    const now = Date.now();
    gone = gone.filter((t) => now - t < 60_000).concat(now);
    if (gone.length <= 2) win.loadURL('app://solarbloom/?title=1');
    else
      win.loadURL(
        'data:text/html;charset=utf-8,' +
          encodeURIComponent(
            '<body style="background:#0e2224;color:#fffcf3;font:20px system-ui;display:grid;place-items:center;height:100vh;margin:0;text-align:center">' +
              '<div><h1>Your garden is saved</h1><p>Solarbloom stopped and couldn’t start again. Close it and open it once more.</p></div></body>',
          ),
      );
  });
  win.webContents.on('unresponsive', () => log('renderer unresponsive'));
  win.webContents.on('responsive', () => log('renderer responsive again'));
  // E22.11: the game pauses while the Deck (or computer) sleeps.
  powerMonitor.on('suspend', () => win.webContents.send('sb:power', 'suspend'));
  powerMonitor.on('resume', () => win.webContents.send('sb:power', 'resume'));
  startUpdates(win);
});

app.on('window-all-closed', () => app.quit());
