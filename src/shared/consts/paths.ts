import fs from 'fs';
import path from 'path';
import { app, ipcRenderer } from 'electron';

const escapeSpace = (path: string) =>
  process.platform === 'darwin' ? path.replace(' ', `\ `) : path;

const appDataDir = escapeSpace(
  app ? app.getPath('appData') : ipcRenderer.sendSync('get-path', 'appData')
);

/**
 * Exports
 * =============================================================================
 */
export const walletDataDir = path.join(appDataDir, 'Nexus Wallet');
const settingsFileName = 'settings.json';
export const settingsFilePath = path.join(walletDataDir, settingsFileName);

export const defaultCoreDataDir =
  process.platform === 'win32' || process.platform === 'darwin'
    ? path.join(appDataDir, 'Nexus')
    : path.join(process.env.HOME || '', '/.Nexus');

export const assetsParentDir =
  app
    ? app.isPackaged
      ? process.resourcesPath
      : path.resolve(__dirname, '..')
    : ipcRenderer.sendSync('get-assets-parent-dir');
export const assetsDir = path.join(assetsParentDir, 'assets');

export const assetsByPlatformDir =
  process.platform === 'win32' || process.platform === 'darwin'
    ? path.join(assetsDir, process.platform)
    : path.join(assetsDir, 'linux');

export const homeDir =
  process.platform === 'win32' ? process.env.USERPROFILE : process.env.HOME;

export const modulesDir = path.join(walletDataDir, 'modules');

/**
 * Start
 * =============================================================================
 */
if (!fs.existsSync(walletDataDir)) {
  fs.mkdirSync(walletDataDir);
}
if (!fs.existsSync(modulesDir)) {
  fs.mkdirSync(modulesDir);
}
