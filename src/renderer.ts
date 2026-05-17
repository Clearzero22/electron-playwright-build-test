import './index.css';

interface NavigateResult {
  url: string;
  title: string;
  success: boolean;
  error?: string;
}

interface ElectronAPI {
  selectDataDir: () => Promise<string | null>;
  getDataDir: () => Promise<string>;
  initBrowser: (channel: 'chromium' | 'chrome') => Promise<{ success: boolean }>;
  closeBrowser: () => Promise<{ success: boolean }>;
  navigate: (url: string) => Promise<NavigateResult>;
  setChannel: (channel: 'chromium' | 'chrome') => Promise<{ success: boolean }>;
  checkBrowser: (channel: 'chromium' | 'chrome') => Promise<{ channel: string; available: boolean }>;
  getBrowserVersion: () => Promise<{ chromium: boolean; chrome: boolean; error?: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

let currentChannel: 'chromium' | 'chrome' = 'chromium';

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
      document.getElementById('start-chromium-btn')!.disabled = !result.chromium && !result.chrome;
    }
  } catch (error) {
    log(`检查浏览器失败: ${error}`);
  }
}

function getSelectedChannel(): 'chromium' | 'chrome' {
  const radios = document.getElementsByName('browser') as NodeListOf<HTMLInputElement>;
  for (const radio of radios) {
    if (radio.checked) {
      return radio.value as 'chromium' | 'chrome';
    }
  }
  return 'chromium';
}

async function init() {
  log('应用启动');

  const selectDirBtn = document.getElementById('select-dir-btn');
  const navigateBtn = document.getElementById('navigate-btn');
  const startBrowserBtn = document.getElementById('start-chromium-btn');
  const closeBrowserBtn = document.getElementById('close-browser-btn');
  const urlInput = document.getElementById('url-input') as HTMLInputElement;

  // 浏览器选择
  const browserRadios = document.getElementsByName('browser');
  for (const radio of browserRadios) {
    radio.addEventListener('change', async () => {
      currentChannel = getSelectedChannel();
      await window.electronAPI.setChannel(currentChannel);
      log(`已选择浏览器: ${currentChannel}`);
    });
  }

  // 选择目录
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

  // 导航按钮
  navigateBtn?.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) {
      log('请输入网址');
      return;
    }

    let fullUrl = url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      fullUrl = 'https://' + url;
      log(`自动添加 https:// 前缀: ${fullUrl}`);
    }

    log(`正在打开: ${fullUrl}`);
    try {
      const result = await window.electronAPI.navigate(fullUrl);
      if (result.success) {
        log(`已打开: ${result.title}`);
        log(`URL: ${result.url}`);
        closeBrowserBtn!.disabled = false;
      } else {
        log(`打开失败: ${result.error}`);
      }
    } catch (error) {
      log(`错误: ${error}`);
    }
  });

  // URL 输入框回车事件
  urlInput?.addEventListener('keypress', async (e) => {
    if (e.key === 'Enter') {
      navigateBtn?.click();
    }
  });

  // 启动浏览器
  startBrowserBtn?.addEventListener('click', async () => {
    const channel = getSelectedChannel();
    log(`启动浏览器: ${channel}...`);
    try {
      await window.electronAPI.initBrowser(channel);
      log(`${channel === 'chromium' ? 'Chromium' : 'Chrome'} 启动成功`);
      closeBrowserBtn!.disabled = false;
    } catch (error) {
      log(`启动失败: ${error}`);
    }
  });

  // 关闭浏览器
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
