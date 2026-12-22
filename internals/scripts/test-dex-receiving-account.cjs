const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const babel = require('@babel/core');
const helper = { exports: {} };
vm.runInNewContext(babel.transformFileSync('src/App/Dex/receivingAccount.js', {
  configFile: false, babelrc: false,
  presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]],
}).code, { module: helper, exports: helper.exports });
const source = fs.readFileSync('src/App/Dex/index.js', 'utf8');
const ast = babel.parseSync(source, { configFile: false, babelrc: false, presets: ['@babel/preset-react'] });
let transactSource;
babel.traverse(ast, { FunctionDeclaration(path) {
  if (path.node.id.name === 'transact') transactSource = source.slice(path.node.start, path.node.end);
} });

function setup(options = {}) {
  const calls = [], errors = [], messages = [];
  let refreshes = 0, confirmations = 0;
  const environment = {
    __: (text, values) => text.replace('%{address}', values?.address || ''),
    lock: { current: false }, context: { current: 0 }, signedIn: true,
    session: 'session', genesis: 'owner', quote: 'token',
    activeSessionIdAtom: 'session', userGenesisAtom: 'owner',
    store: { get: atom => atom }, createdAccounts: { current: new Map() },
    setBusy() {}, setError: value => errors.push(value), setMessage: value => messages.push(value),
    setTo() {}, setRevision() {},
    accountsQuery: { refetch() { refreshes++; } }, balancesQuery: { refetch() {} },
    confirm: async () => { confirmations++; return options.confirm !== false; },
    confirmPin: async () => options.cancelPin ? undefined : 'test-pin',
    loadListings: async () => new Map([['token', options.listed !== false]]),
    ensureReceivingAccount: helper.exports.ensureReceivingAccount,
    callAPI: async (endpoint, params) => {
      calls.push({ endpoint, params });
      if (endpoint === 'finance/list/any') {
        if (options.switchBeforeCreate) environment.context.current++;
        return options.accounts ?? [];
      }
      if (endpoint === 'tokens/create/account') {
        if (options.failCreation) throw new Error('Creation failed');
        if (options.switchAfterCreate) environment.context.current++;
        return options.invalidCreation ? { success: false } : { address: 'new-wallet', txid: 'creation-tx' };
      }
      if (options.failTrade) throw new Error('Trade failed');
      return { txid: 'trade-tx' };
    },
  };
  vm.runInNewContext(`${transactSource}; this.transact = transact;`, environment);
  return { environment, calls, errors, messages, refreshes: () => refreshes, confirmations: () => confirmations };
}

(async () => {
  for (const endpoint of ['market/create/ask', 'market/execute/order']) {
    const run = setup();
    await run.environment.transact(endpoint, { from: 'nxs-wallet' }, 'Review purchase', true);
    assert.deepEqual(run.calls.map(c => c.endpoint), ['finance/list/any', 'tokens/create/account', endpoint]);
    assert.equal(run.calls[1].params.token, 'token');
    assert.equal(run.calls[1].params.name, undefined);
    assert.equal(run.calls[2].params.to, 'new-wallet');
    assert.equal(run.confirmations(), 1);
    assert(run.refreshes() > 0);
  }
  const existing = setup({ accounts: [{ token: 'token', address: 'existing-wallet' }] });
  await existing.environment.transact('market/create/ask', {}, 'Buy', true);
  assert.deepEqual(existing.calls.map(c => c.endpoint), ['finance/list/any', 'market/create/ask']);
  assert.equal(existing.calls[1].params.to, 'existing-wallet');
  const pages = [];
  const laterWallet = await helper.exports.ensureReceivingAccount({
    token: 'token', pin: 'test-pin', assertCurrent() {}, onCreated() { assert.fail('Must reuse the later-page wallet'); },
    api: async (endpoint, params) => {
      assert.equal(endpoint, 'finance/list/any'); pages.push(params.page);
      return params.page === 0 ? Array.from({ length: 100 }, (_, i) => ({ token: 'other', address: String(i) })) : [{ token: 'token', address: 'later-wallet' }];
    },
  });
  assert.equal(laterWallet.address, 'later-wallet');
  assert.deepEqual(pages, [0, 1]);

  for (const options of [{ confirm: false }, { cancelPin: true }, { listed: false }]) {
    const run = setup(options);
    await run.environment.transact('market/create/ask', {}, 'Buy', true);
    assert.equal(run.calls.length, 0);
    assert.equal(run.environment.lock.current, false);
  }
  for (const options of [{ failCreation: true }, { invalidCreation: true }, { accounts: {} }, { switchBeforeCreate: true }, { switchAfterCreate: true }]) {
    const run = setup(options);
    await run.environment.transact('market/create/ask', {}, 'Buy', true);
    assert(!run.calls.some(c => c.endpoint.startsWith('market/')));
    assert(run.errors.at(-1));
  }
  const retry = setup({ failTrade: true });
  await retry.environment.transact('market/create/ask', {}, 'Buy', true);
  assert(retry.messages.at(-1).includes('new-wallet'));
  await retry.environment.transact('market/create/ask', {}, 'Buy', true);
  assert.equal(retry.calls.filter(c => c.endpoint === 'tokens/create/account').length, 1);

  for (const endpoint of ['market/create/bid', 'market/cancel/order']) {
    const run = setup();
    await run.environment.transact(endpoint, { to: 'chosen-wallet' }, 'Review');
    assert.deepEqual(run.calls.map(c => c.endpoint), [endpoint]);
    assert.equal(run.calls[0].params.to, 'chosen-wallet');
  }
  const locked = setup();
  locked.environment.lock.current = true;
  await locked.environment.transact('market/create/ask', {}, 'Buy', true);
  assert.equal(locked.calls.length, 0);
  console.log('PASS: buy/create and execution, existing wallet reuse, cancellation, listing checks, creation failures, context changes, retry reuse, refresh, and unchanged sell/cancel flows.');
})().catch(error => { console.error(error); process.exitCode = 1; });
