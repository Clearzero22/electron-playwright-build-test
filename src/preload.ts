import { contextBridge, ipcRenderer } from 'electron';

export type BrowserChannel = 'chromium' | 'chrome';

export interface ElectronAPI {
  selectDataDir: () => Promise<string | null>;
  getDataDir: () => Promise<string>;
  initBrowser: (channel: BrowserChannel) => Promise<{ success: boolean }>;
  closeBrowser: () => Promise<{ success: boolean }>;
  checkBrowser: (channel: BrowserChannel) => Promise<{ channel: BrowserChannel; available: boolean }>;
  getBrowserVersion: () => Promise<{ chromium: boolean; chrome: boolean; error?: string }>;
}

const electronAPI: ElectronAPI = {
  selectDataDir: () => ipcRenderer.invoke('select-data-dir'),
  getDataDir: () => ipcRenderer.invoke('get-data-dir'),
  initBrowser: (channel: BrowserChannel) => ipcRenderer.invoke('init-browser', channel),
  closeBrowser: () => ipcRenderer.invoke('close-browser'),
  checkBrowser: (channel: BrowserChannel) => ipcRenderer.invoke('check-browser', channel),
  getBrowserVersion: () => ipcRenderer.invoke('get-browser-version'),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
