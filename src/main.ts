import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { BrowserManager, BrowserChannel } from './browser-manager';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

// This is the default data directory
let currentDataDir: string = '';
let browserManager: BrowserManager | null = null;
let currentChannel: BrowserChannel = 'chromium';

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  // Open the DevTools.
  mainWindow.webContents.openDevTools();
};

// IPC: 选择数据目录
ipcMain.handle('select-data-dir', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory'],
    title: '选择 Playwright 数据目录',
  });

  if (!result.canceled && result.filePaths.length > 0) {
    currentDataDir = result.filePaths[0];
    return currentDataDir;
  }
  return null;
});

// IPC: 获取当前数据目录
ipcMain.handle('get-data-dir', () => {
  return currentDataDir;
});

// IPC: 初始化浏览器
ipcMain.handle('init-browser', async (_, channel: BrowserChannel) => {
  if (!currentDataDir) {
    throw new Error('请先选择数据目录');
  }

  currentChannel = channel;
  browserManager = new BrowserManager({
    channel,
    dataDir: currentDataDir,
  });

  await browserManager.launch();

  return { success: true };
});

// IPC: 关闭浏览器
ipcMain.handle('close-browser', async () => {
  if (browserManager) {
    await browserManager.close();
    browserManager = null;
  }
  return { success: true };
});

// IPC: 导航到指定 URL
ipcMain.handle('navigate', async (_, url: string) => {
  if (!currentDataDir) {
    throw new Error('请先选择数据目录');
  }

  if (!browserManager) {
    browserManager = new BrowserManager({
      channel: currentChannel,
      dataDir: currentDataDir,
    });
  }

  const result = await browserManager.navigate(url);
  return result;
});

// IPC: 设置浏览器渠道
ipcMain.handle('set-channel', async (_, channel: BrowserChannel) => {
  currentChannel = channel;
  return { success: true };
});

// IPC: 检查浏览器是否可用
ipcMain.handle('check-browser', async (_, channel: BrowserChannel) => {
  const available = await BrowserManager.checkBrowserAvailable(channel);
  return { channel, available };
});

// IPC: 获取浏览器版本信息
ipcMain.handle('get-browser-version', async () => {
  try {
    const chromiumAvailable = await BrowserManager.checkBrowserAvailable('chromium');
    const chromeAvailable = await BrowserManager.checkBrowserAvailable('chrome');
    return {
      chromium: chromiumAvailable,
      chrome: chromeAvailable,
    };
  } catch (error) {
    return { chromium: false, chrome: false, error: String(error) };
  }
});

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on('ready', createWindow);

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
