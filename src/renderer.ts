import './index.css';

interface ElectronAPI {
  selectDataDir: () => Promise<string | null>;
  getDataDir: () => Promise<string>;
  initBrowser: (channel: 'chromium' | 'chrome') => Promise<{ success: boolean }>;
  closeBrowser: () => Promise<{ success: boolean }>;
  checkBrowser: (channel: 'chromium' | 'chrome') => Promise<{ channel: string; available: boolean }>;
  getBrowserVersion: () => Promise<{ chromium: boolean; chrome: boolean; error?: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

function log(message: string) {
  const logOutput = document.getElementById('log-output');
  if (logOutput) {
    const time = new Date().toLocaleTimeString();
    logOutput.innerHTML += `<div>[${time}] ${message}</div>`;
    logOutput.scrollTop = logOutput.scrollHeight;
  }
  console.log(message);
}

function updateStatus(elementId: string, available: boolean) {
  const element = document.getElementById(elementId);
  if (element) {
    element.textContent = available ? '可用' : '不可用';
    element.className = `status ${available ? 'available' : 'unavailable'}`;
  }
}

async function checkBrowsers() {
  log('检查浏览器状态...');
  try {
    const result = await window.electronAPI.getBrowserVersion();
    updateStatus('chromium-status', result.chromium);
    updateStatus('chrome-status', result.chrome);
    log(`Chromium: ${result.chromium ? '可用' : '不可用'}`);
    log(`Chrome: ${result.chrome ? '可用' : '不可用'}`);

    const dataDir = document.getElementById('data-dir-input') as HTMLInputElement;
    if (dataDir.value) {
      document.getElementById('start-chromium-btn')!.disabled = !result.chromium;
      document.getElementById('start-chrome-btn')!.disabled = !result.chrome;
    }
  } catch (error) {
    log(`检查浏览器失败: ${error}`);
  }
}

async function init() {
  log('应用启动');

  const selectDirBtn = document.getElementById('select-dir-btn');
  const startChromiumBtn = document.getElementById('start-chromium-btn');
  const startChromeBtn = document.getElementById('start-chrome-btn');
  const closeBrowserBtn = document.getElementById('close-browser-btn');

  selectDirBtn?.addEventListener('click', async () => {
    log('点击选择目录按钮');
    const dir = await window.electronAPI.selectDataDir();
    if (dir) {
      const input = document.getElementById('data-dir-input') as HTMLInputElement;
      input.value = dir;
      log(`已选择数据目录: ${dir}`);
      await checkBrowsers();
    }
  });

  startChromiumBtn?.addEventListener('click', async () => {
    log('启动 Chromium...');
    try {
      await window.electronAPI.initBrowser('chromium');
      log('Chromium 启动成功');
      closeBrowserBtn!.disabled = false;
    } catch (error) {
      log(`启动失败: ${error}`);
    }
  });

  startChromeBtn?.addEventListener('click', async () => {
    log('启动 Chrome...');
    try {
      await window.electronAPI.initBrowser('chrome');
      log('Chrome 启动成功');
      closeBrowserBtn!.disabled = false;
    } catch (error) {
      log(`启动失败: ${error}`);
    }
  });

  closeBrowserBtn?.addEventListener('click', async () => {
    log('关闭浏览器...');
    try {
      await window.electronAPI.closeBrowser();
      log('浏览器已关闭');
      closeBrowserBtn!.disabled = true;
    } catch (error) {
      log(`关闭失败: ${error}`);
    }
  });

  await checkBrowsers();
}

init();
