import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';

export type BrowserChannel = 'chromium' | 'chrome';

export interface PlaywrightConfig {
  channel: BrowserChannel;
  dataDir: string;
}

export interface NavigateResult {
  url: string;
  title: string;
  success: boolean;
  error?: string;
}

export class BrowserManager {
  private browser: Browser | null = null;
  private config: PlaywrightConfig;
  private userDataDir: string = '';

  constructor(config: PlaywrightConfig) {
    this.config = config;
  }

  getUserDataDir(): string {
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

    this.userDataDir = this.getUserDataDir();

    // 关键 Chrome Flag
    const args = [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-extensions',
      '--start-maximized',
      '--disable-infobars',
      '--disable-web-security',
      '--disable-popup-blocking',
      '--ignore-certificate-errors',
    ];

    // 使用 launchPersistentContext（Playwright 新版本要求）
    const context = await chromium.launchPersistentContext(this.userDataDir, {
      channel: this.config.channel as 'chromium' | 'chrome',
      headless: false,
      args,
      ignoreDefaultArgs: ['--enable-automation'],
    });

    this.browser = context.browser();
    console.log(`启动浏览器: ${this.config.channel}, 数据目录: ${this.userDataDir}`);
    return this.browser;
  }

  async createContext(): Promise<BrowserContext> {
    const browser = await this.launch();
    const contexts = browser.contexts();
    if (contexts.length > 0) {
      return contexts[0];
    }
    throw new Error('无法获取浏览器上下文');
  }

  async navigate(url: string): Promise<NavigateResult> {
    try {
      const context = await this.createContext();

      // 注入反检测脚本
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', {
          get: () => undefined,
        });
        (window as any).chrome = { runtime: {} };
        Object.defineProperty(navigator, 'plugins', {
          get: () => [1, 2, 3, 4, 5],
        });
        Object.defineProperty(navigator, 'languages', {
          get: () => ['zh-CN', 'zh', 'en', 'en-US'],
        });
        (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Array = undefined;
        (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Promise = undefined;
        (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Symbol = undefined;
      });

      const page: Page = await context.newPage();

      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

      const title = await page.title();
      const finalUrl = page.url();

      return {
        url: finalUrl,
        title,
        success: true,
      };
    } catch (error) {
      return {
        url,
        title: '',
        success: false,
        error: String(error),
      };
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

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
