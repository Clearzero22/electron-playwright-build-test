import { chromium, Browser } from 'playwright';
import path from 'node:path';
import fs from 'node:fs';

export type BrowserChannel = 'chromium' | 'chrome';

export interface PlaywrightConfig {
  channel: BrowserChannel;
  dataDir: string;
}

export class BrowserManager {
  private browser: Browser | null = null;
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

    const options = {
      channel: this.config.channel as 'chromium' | 'chrome',
      headless: false,
      args: [
        `--user-data-dir=${userDataDir}`,
        '--disable-dev-shm-usage',
        '--no-sandbox',
      ],
    };

    console.log(`启动浏览器: ${this.config.channel}, 数据目录: ${userDataDir}`);

    this.browser = await chromium.launch(options);
    return this.browser;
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
