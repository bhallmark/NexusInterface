const { spawnSync } = require('node:child_process');
const path = require('node:path');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
for (const args of [[], ['--onboarded']]) {
  const result = spawnSync(require('electron'), [
    path.join(__dirname, 'smokeProduction.cjs'), ...args,
  ], { env, stdio: 'inherit', windowsHide: true, timeout: 45000 });
  if (result.error) console.error(result.error);
  if (result.status !== 0) process.exit(result.status || 1);
}
