const { app, BrowserWindow, globalShortcut, ipcMain, screen, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let win;
let isVisible = true;
let clickThrough = false;
let currentOpacity = 0.85; // 啟動時從狀態檔還原；滑桿初始值由 get-opacity 同步，避免顯示與實際脫鉤

// 視窗位置/大小/透明度：關閉時寫入，下次啟動還原
const stateFile = path.join(app.getPath('userData'), 'ghost-state.json');

function loadState() {
  try { return JSON.parse(fs.readFileSync(stateFile, 'utf8')); }
  catch { return {}; }
}

function saveState(state) {
  try { fs.writeFileSync(stateFile, JSON.stringify(state)); }
  catch (err) { console.warn('[ghost-chat] 狀態存檔失敗：', err); }
}

// 還原的位置可能落在已拔掉的外接螢幕上，須與任一螢幕工作區有交集才採用
function boundsOnScreen(b) {
  if (!b || typeof b.x !== 'number') return false;
  return screen.getAllDisplays().some(d => {
    const a = d.workArea;
    return b.x < a.x + a.width && b.x + b.width > a.x &&
           b.y < a.y + a.height && b.y + b.height > a.y;
  });
}

// 把 claude partition 的 session cookies 強制轉成持久 cookies（30 天）
// 否則 claude.ai 登入用 session cookie，關 app 就失效
function makeCookiesPersistent() {
  const s = session.fromPartition('persist:claude');
  s.cookies.on('changed', async (_e, cookie, _cause, removed) => {
    if (removed) return;
    if (cookie.session) {
      try {
        const url = `${cookie.secure ? 'https' : 'http'}://${cookie.domain.replace(/^\./, '')}${cookie.path}`;
        await s.cookies.set({
          url,
          name: cookie.name,
          value: cookie.value,
          domain: cookie.domain,
          path: cookie.path,
          secure: cookie.secure,
          httpOnly: cookie.httpOnly,
          sameSite: cookie.sameSite,
          expirationDate: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
        });
      } catch (err) { /* 有些 cookie 無法修改，忽略 */ }
    }
  });
}

// webview 內 target=_blank / window.open 不開原生新視窗（有邊框、不透明，會破壞偽裝），
// 一律丟給系統預設瀏覽器
function interceptPopups() {
  app.on('web-contents-created', (_e, contents) => {
    if (contents.getType() !== 'webview') return;
    contents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
  });
}

function createWindow() {
  const primary = screen.getPrimaryDisplay();
  const { x: px, y: py } = primary.workArea;

  const saved = loadState();
  if (typeof saved.opacity === 'number') currentOpacity = saved.opacity;
  const bounds = boundsOnScreen(saved.bounds)
    ? saved.bounds
    : { x: px + 100, y: py + 100, width: 700, height: 500 };

  win = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    x: bounds.x,
    y: bounds.y,
    transparent: false,
    frame: false,
    alwaysOnTop: true,
    hasShadow: true,
    resizable: true,
    skipTaskbar: true,
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#00000000',
    backgroundMaterial: 'acrylic',
    vibrancy: 'under-window',
    roundedCorners: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });

  win.loadFile('index.html');
  win.setAlwaysOnTop(true, 'floating');
  win.setOpacity(currentOpacity);
  win.once('ready-to-show', () => {
    win.show();
    win.moveTop();
  });
  win.on('close', () => {
    saveState({ bounds: win.getBounds(), opacity: currentOpacity });
  });
}

let hotkey = null; // 實際註冊成功的 顯示/隱藏 快捷鍵；null = 都失敗

function toggleVisible() {
  if (isVisible) {
    win.hide();
  } else {
    win.show();
    win.focus(); // renderer 的 focus 事件會接手把游標放進 claude webview
  }
  isVisible = !isVisible;
}

app.whenReady().then(() => {
  makeCookiesPersistent();
  interceptPopups();
  createWindow();

  // Alt+Z 可能被其他程式佔走；註冊失敗時退回備用鍵。
  // 沒拿到 Alt+Z 就保留工作列圖示，否則 hide 之後沒有任何入口叫回視窗
  for (const key of ['Alt+Z', 'Ctrl+Alt+Z']) {
    if (globalShortcut.register(key, toggleVisible)) { hotkey = key; break; }
  }
  if (hotkey !== 'Alt+Z') {
    win.setSkipTaskbar(false);
    console.warn('[ghost-chat] Alt+Z 註冊失敗，顯示/隱藏快捷鍵：', hotkey || '無（改用工作列）');
  }

  globalShortcut.register('Ctrl+Shift+G', () => {
    clickThrough = !clickThrough;
    win.setIgnoreMouseEvents(clickThrough, { forward: true });
    win.webContents.send('click-through-changed', clickThrough);
  });
});

ipcMain.on('set-opacity', (_e, val) => {
  currentOpacity = val;
  if (win) win.setOpacity(val);
});

ipcMain.handle('get-opacity', () => currentOpacity);

ipcMain.on('close-app', () => app.quit());

ipcMain.on('minimize-app', () => {
  if (!win) return;
  if (hotkey) {
    win.hide();
    isVisible = false;
  } else {
    win.minimize(); // 沒有快捷鍵可叫回時不能 hide，改一般最小化（工作列可還原）
  }
});

// 退出前把 persist:claude 的 cookies flush 到磁碟，避免快速退出時最後一批沒落地又要重登
let cookiesFlushed = false;
app.on('will-quit', (e) => {
  globalShortcut.unregisterAll();
  if (!cookiesFlushed) {
    e.preventDefault();
    session.fromPartition('persist:claude').cookies.flushStore()
      .catch(() => {})
      .finally(() => { cookiesFlushed = true; app.quit(); });
  }
});
app.on('window-all-closed', () => app.quit());
