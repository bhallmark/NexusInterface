// Market/create expects the amount being DEBITED for both bids and asks.
// Keep decimal inputs as strings all the way to the core.
// Buy/Sell refer to the Nexus token. Prices remain token units per NXS.
//a JSON number as plain decimal text, String() gives 1e-7 or 1e+21 for very small or big values
export function plainNumber(value) {
  const text = String(value).trim();
  const match = /^(\d+)(?:\.(\d+))?e([+-]?\d+)$/i.exec(text);
  if (!match) return text;
  const digits = match[1] + (match[2] || '');
  const point = match[1].length + Number(match[3]);
  const whole = point <= 0 ? '0' : digits.slice(0, point).padEnd(point, '0');
  const fraction = point <= 0 ? '0'.repeat(-point) + digits : digits.slice(point);
  const trimmed = fraction.replace(/0+$/, '');
  return trimmed ? `${whole.replace(/^0+(?=\d)/, '')}.${trimmed}` : whole.replace(/^0+(?=\d)/, '');
}

export function units(value, decimals) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new Error('Unknown token precision');
  const text = plainNumber(value);
  if (!/^\d+(\.\d+)?$/.test(text)) throw new Error('Enter a positive decimal amount');
  const [whole, fraction = ''] = text.split('.');
  if (fraction.length > decimals) throw new Error(`Use at most ${decimals} decimal places`);
  return BigInt(whole + fraction.padEnd(decimals, '0'));
}

export function validateOrder({ amount, price, from, to, quote, side }) {
  if (!from || !to || !quote) throw new Error('Select sending and receiving accounts');
  if (String(from.token) !== (side === 'sell' ? quote : '0') ||
      String(to.token) !== (side === 'sell' ? '0' : quote)) throw new Error('Account tokens do not match this market');
  const quoteAccount = side === 'sell' ? from : to;
  const decimals = Number(quoteAccount.decimals);
  const debit = units(amount, side === 'sell' ? decimals : 6);
  const rate = units(price, decimals);
  if (debit <= 0n || rate <= 0n) throw new Error('Amount and price must be greater than zero');
  if (debit > units(from.balance, side === 'sell' ? decimals : 6)) throw new Error('Insufficient available balance');
  const credit = side === 'sell' ? debit * 1000000n / rate : debit * rate / 1000000n;
  if (credit === 0n) throw new Error('Order is below the receiving token precision');
  return { market: `NXS/${quote}`, amount, price, from: from.address, to: to.address };
}

export function readOrders(result) {
  if (Array.isArray(result?.orders)) return result.orders;
  if (!result || !Array.isArray(result.bids) || !Array.isArray(result.asks)) {
    throw new Error('The core returned an unsupported order book response');
  }
  return [...result.bids, ...result.asks];
}

// Display the same rounded credit amount used by the core, without float math.
export function estimateReceive(amount, price, decimals, side) {
  const debit = units(amount, side === 'sell' ? decimals : 6);
  const rate = units(price, decimals);
  if (debit <= 0n || rate <= 0n) throw new Error('Amount and price must be greater than zero');
  const precision = side === 'sell' ? 6 : decimals;
  const credit = side === 'sell' ? debit * 1000000n / rate : debit * rate / 1000000n;
  const digits = credit.toString().padStart(precision + 1, '0');
  return precision ? `${digits.slice(0, -precision)}.${digits.slice(-precision)}` : digits;
}

export function matchesPair(order, quote) {
  const offered = String(order.contract?.token);
  const requested = String(order.order?.token);
  return (offered === '0' && requested === quote) || (offered === quote && requested === '0');
}
