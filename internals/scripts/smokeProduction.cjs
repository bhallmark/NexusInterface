// Run with Electron after npm run build. Uses a disposable profile, never a wallet profile.
const { app } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-startup-'));
const onboarded = process.argv.includes('--onboarded');
app.setPath('appData', profile);
app.setPath('userData', path.join(profile, 'electron'));
fs.mkdirSync(path.join(profile, 'Nexus Wallet'));
fs.writeFileSync(path.join(profile, 'Nexus Wallet', 'settings.json'), JSON.stringify({
  manualDaemon: true, sendUsageData: false, devMode: false, autoUpdate: false,
  ...(onboarded ? { locale: 'en', acceptedAgreement: true, liteModeNoticeDisabled: true } : {}),
}));
process.env.NODE_ENV = 'production';
let finished = false;
const finish = (code) => {
  if (finished) return;
  finished = true;
  app.exit(code);
};
setTimeout(() => { console.error('Timed out waiting for production UI'); finish(1); }, 30000);
app.on('web-contents-created', (_event, contents) => {
  contents.debugger.attach('1.3');
  contents.debugger.sendCommand('Runtime.enable');
  contents.debugger.on('message', (_event, method, params) => {
    if (method === 'Runtime.exceptionThrown') console.error('Exception:', JSON.stringify(params));
  });
  contents.on('console-message', (_event, ...args) => console.log('Renderer:', ...args));
  contents.on('preload-error', (_event, file, error) => console.error('Preload:', file, error));
  contents.on('did-fail-load', (_event, code, description) => console.error('Load:', code, description));
  contents.on('did-finish-load', async () => {
    try {
      const result = await contents.executeJavaScript(`new Promise(resolve => {
        let attempts = 0;
        const timer = setInterval(() => {
          const root = document.getElementById('root');
          const ready = ${onboarded} ? !!document.getElementById('page-content') : root?.innerText.includes('License Agreement');
          if (ready || ++attempts >= 100) {
            clearInterval(timer);
            resolve({ ready, children: root?.children.length, text: root?.innerText.slice(0, 300) });
          }
        }, 100);
      })`);
      console.log('Production UI:', JSON.stringify(result));
      finish(result.ready ? 0 : 1);
    } catch (error) { console.error(error); finish(1); }
  });
});
app.on('browser-window-created', (_event, window) => { window.show = () => {}; });
require('../../build/main.prod.js');
