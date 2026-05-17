# Playwright 集成方案规划

## 背景

在 Electron 应用中集成 Playwright，使用户能够直接使用浏览器自动化功能。

## 目标

1. **双浏览器支持**: 同时支持自动下载的 Chromium 和用户已安装的 Chrome
2. **开箱即用**: 安装应用后首次启动时自动下载浏览器
3. **可配置数据目录**: 用户可选择自定义目录存储 Playwright 数据（浏览器配置、缓存等）
4. **user-data-dir 支持**: 支持指定 Chromium/Chrome 的用户数据目录

---

## 技术方案

### 1. 依赖安装

```bash
# 安装 Playwright 核心包
npm install playwright
```

### 2. 浏览器支持

Playwright 支持两种 Chromium 渠道：

| 渠道 | 说明 | 用途 |
|------|------|------|
| `chromium` | Playwright 自动下载的 Chromium | 默认，随应用分发 |
| `chrome` | 用户已安装的 Chrome 浏览器 | 使用用户自己的浏览器 |

### 3. 自定义数据目录

通过 `--user-data-dir` 参数指定浏览器配置目录：

```typescript
import { chromium } from 'playwright';

const options = {
  channel: 'chromium', // 或 'chrome'
  args: [
    `--user-data-dir=${path.join(customDataDir, 'browser-profile')}`,
  ],
};

const browser = await chromium.launch(options);
```

---

## 实现步骤

### 第一步: 安装 Playwright 依赖

```bash
npm install playwright
npm install -D @playwright/browsers
```

### 第二步: 创建浏览器管理模块

在 `src/` 下创建 `browser-manager.ts`:

```typescript
// src/browser-manager.ts
import { chromium, firefox, webkit, Browser } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';

export type BrowserChannel = 'chromium' | 'chrome';

export interface PlaywrightConfig {
  channel: BrowserChannel;  // 'chromium' = Playwright下载的, 'chrome' = 用户安装的
  dataDir: string;          // 用户自定义的数据目录
}

export class BrowserManager {
  private browser: Browser | null = null;
  private config: PlaywrightConfig;

  constructor(config: PlaywrightConfig) {
    this.config = config;
  }

  // 获取浏览器的 user-data-dir
  private getUserDataDir(): string {
    const profileDir = path.join(this.config.dataDir, 'profiles', this.config.channel);
    if (!fs.existsSync(profileDir)) {
      fs.mkdirSync(profileDir, { recursive: true });
    }
    return profileDir;
  }

  async launch(): Promise<Browser> {
    if (this.browser) {
      return this.browser;
    }

    const userDataDir = this.getUserDataDir();

    const options = {
      channel: this.config.channel as 'chromium' | 'chrome',
      headless: false,  // 可改为 true 用于无头模式
      args: [
        `--user-data-dir=${userDataDir}`,
        '--disable-dev-shm-usage',
        '--no-sandbox',
      ],
    };

    console.log(`启动浏览器: ${this.config.channel}, 数据目录: ${userDataDir}`);

    switch (this.config.channel) {
      case 'chrome':
        this.browser = await chromium.launch(options);
        break;
      case 'chromium':
      default:
        this.browser = await chromium.launch(options);
        break;
    }

    return this.browser;
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  // 检查浏览器是否可用
  static async checkBrowserAvailable(channel: BrowserChannel): Promise<boolean> {
    try {
      const browser = await chromium.launch({
        channel,
        headless: true,
      });
      await browser.close();
      return true;
    } catch {
      return false;
    }
  }
}
```

### 第三步: 创建 IPC 通信层

在 `src/main.ts` 中添加主进程通信：

```typescript
import { ipcMain, dialog } from 'electron';
import path from 'node:path';
import { BrowserManager } from './browser-manager';

// 存储当前 BrowserManager 实例
let browserManager: BrowserManager | null = null;
let currentDataDir: string = '';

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

// IPC: 初始化浏览器
ipcMain.handle('init-browser', async (_, config: { browserType: string }) => {
  if (!currentDataDir) {
    throw new Error('请先选择数据目录');
  }

  browserManager = new BrowserManager({
    browserType: config.browserType as 'chromium' | 'firefox' | 'webkit',
    dataDir: currentDataDir,
  });

  await browserManager.ensureBrowserInstalled();
  await browserManager.launch();

  return { success: true };
});

// IPC: 执行浏览器操作
ipcMain.handle('browser-navigate', async (_, url: string) => {
  if (!browserManager) {
    throw new Error('浏览器未初始化');
  }

  const browser = await browserManager.launch();
  const page = await browser.newPage();
  await page.goto(url);

  const title = await page.title();
  await page.close();

  return { title };
});
```

### 第四步: 配置打包

在 `forge.config.ts` 中配置打包选项：

```typescript
const config: ForgeConfig = {
  packagerConfig: {
    asar: {
      unpack: '**/*.{node,dll}', // 解压本地模块
    },
    extraResource: [
      // 可选: 将浏览器缓存目录打包进去（不推荐，体积太大）
    ],
  },
  // ...
};
```

### 第五步: 渲染进程 UI

在 `src/renderer.ts` 中添加 UI：

```typescript
// 选择数据目录按钮
document.getElementById('select-dir-btn')?.addEventListener('click', async () => {
  const dir = await (window as any).electronAPI.selectDataDir();
  if (dir) {
    console.log('已选择数据目录:', dir);
  }
});

// 启动浏览器按钮
document.getElementById('start-browser-btn')?.addEventListener('click', async () => {
  try {
    await (window as any).electronAPI.initBrowser({ browserType: 'chromium' });
    console.log('浏览器启动成功');
  } catch (error) {
    console.error('启动失败:', error);
  }
});
```

---

## 数据目录结构

用户选择目录后，Playwright 数据将存储为以下结构：

```
user-selected-dir/
├── playwright-browsers/    # 浏览器内核缓存
│   └── chromium-xxx/
├── browser-profile/        # 浏览器用户数据（Cookie、缓存等）
└── playwright-cache/       # Playwright 额外缓存
```

---

## 打包注意事项

### 1. 减小打包体积（可选策略）

- **按需下载**: 首次启动时下载浏览器，而非预打包
- **仅包含 Chromium**: 默认只打包 Chromium（体积最小）
- **压缩浏览器**: 使用 `--compress` 选项

### 2. 安装流程

用户安装后首次启动时：

1. 显示选择数据目录对话框
2. 下载/安装浏览器（可选：显示进度）
3. 启动浏览器

### 3. 错误处理

- 浏览器下载失败：提示用户检查网络
- 数据目录不可写：提示权限问题
- 端口被占用：自动尝试其他端口

---

## 文件变更清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `package.json` | 修改 | 添加 playwright 依赖 |
| `src/browser-manager.ts` | 新建 | 浏览器管理模块 |
| `src/main.ts` | 修改 | 添加 IPC 通信 |
| `src/preload.ts` | 修改 | 暴露 API 到渲染进程 |
| `src/renderer.ts` | 修改 | 添加 UI 交互 |
| `index.html` | 修改 | 添加按钮元素 |
| `forge.config.ts` | 修改 | 打包配置 |

---

## 下一步

1. 确认此方案是否符合预期
2. 确定要使用的浏览器类型（Chromium/Firefox/WebKit）
3. 确定是否需要预打包浏览器，还是首次启动时下载
4. 开始实现代码
