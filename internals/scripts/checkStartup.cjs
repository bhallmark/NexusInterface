const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');

const code = babel.transformFileSync('src/shared/consts/paths.ts', {
  configFile: false,
  babelrc: false,
  presets: [
    ['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }],
    '@babel/preset-typescript',
  ],
}).code;

for (const platform of ['linux', 'darwin', 'win32']) {
  const paths = platform === 'win32' ? path.win32 : path.posix;
  const root = platform === 'win32' ? 'C:\\wallet # test' : '/wallet # test';
  for (const isPackaged of [false, true]) {
    const resourcesPath = paths.join(root, 'resources');
    const expected = isPackaged ? resourcesPath : root;
    for (const renderer of [false, true]) {
      const exports = {};
      vm.runInNewContext(code, {
        exports,
        __dirname: paths.join(root, 'build'),
        process: { platform, resourcesPath, env: { HOME: root, USERPROFILE: root } },
        require(name) {
          if (name === 'path') return paths;
          if (name === 'fs') return { existsSync: () => true };
          if (name === 'electron') return {
            app: renderer ? undefined : { isPackaged, getPath: () => root },
            ipcRenderer: { sendSync: channel => channel === 'get-assets-parent-dir' ? expected : root },
          };
          throw new Error(`Unexpected import: ${name}`);
        },
      });
      assert.equal(exports.assetsDir, paths.join(expected, 'assets'));
    }
  }
}

for (const [page, bundle] of [['app', 'renderer'], ['keyboard', 'keyboard']]) {
  const html = fs.readFileSync(`build/${page}.html`, 'utf8');
  assert.ok(html.includes(`${bundle}.prod.js`));
  assert.ok(!html.includes('process.env'));
  assert.ok(!html.includes('localhost'));
  const scripts = [...html.matchAll(/src=(?:"([^"]+)"|([^\s>]+))/g)];
  assert.ok(scripts.length > 0, `No scripts in ${page}.html`);
  for (const match of scripts) {
    const source = match[1] || match[2];
    assert.ok(fs.existsSync(path.resolve('build', source)), `Missing script: ${source}`);
  }
}
const files = require('../../package.json').build.files;
assert.ok(files.includes('build/**/*'));
assert.ok(!files.some(file => typeof file === 'object' && file.filter?.some(name => name.endsWith('.html'))));
console.log('Startup checks passed: platform asset paths, production HTML and packaging inputs.');
