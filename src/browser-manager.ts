import { chromium, firefox, webkit, Browser, type BrowserContext } from 'playwright';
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
  private context: BrowserContext | null = null;
  private config: PlaywrightConfig;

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

    const userDataDir = this.getUserDataDir();

    // 使用 launchPersistentContext 替代 launch + user-data-dir
    this.context = await chromium.launchPersistentContext(userDataDir, {
      channel: this.config.channel as 'chromium' | 'chrome',
      headless: false,
      args: [
        '--disable-dev-shm-usage',
        '--no-sandbox',
      ],
    });

    this.browser = this.context.browser();
    console.log(`启动浏览器: ${this.config.channel}, 数据目录: ${userDataDir}`);
    return this.browser;
  }

  async close(): Promise<void> {
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  async navigate(url: string): Promise<NavigateResult> {
    try {
      const browser = await this.launch();
      const pages = browser.contexts()[0]?.pages() || [];
      const page = pages.length > 0 ? pages[0] : await browser.contexts()[0]?.newPage();

      if (!page) {
        throw new Error('无法创建新页面');
      }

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
