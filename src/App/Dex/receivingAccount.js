// Recheck the core before creating; a cached UI list may be out of date.
export async function ensureReceivingAccount({ api, token, pin, assertCurrent, cached, onCreated }) {
  assertCurrent();
  const limit = 100;
  for (let page = 0; ; page++) {
    const accounts = await api('finance/list/any', { limit, page });
    assertCurrent();
    if (!Array.isArray(accounts)) throw new Error('Unable to check receiving wallets. Please try again.');
    const existing = accounts.find(account => String(account.token) === token && account.address);
    if (existing) return existing;
    if (accounts.length < limit) break;
  }
  if (cached?.address && String(cached.token) === token) return cached;
  if (!token || token === '0') throw new Error('Select a Nexus token to create a receiving wallet.');
  const result = await api('tokens/create/account', { token, pin });
  if (result?.success === false || typeof result?.address !== 'string' || !result.address) {
    throw new Error('Wallet creation was not confirmed. Check Wallets before retrying.');
  }
  const account = { address: result.address, token, balance: 0 };
  // Retain confirmed creation even if the context changed while awaiting it.
  onCreated(account);
  assertCurrent();
  return account;
}
