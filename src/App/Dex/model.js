// Market/create expects the amount being DEBITED for both bids and asks.
// Keep decimal inputs as strings all the way to the core.
// Buy/Sell refer to the Nexus token. Prices remain token units per NXS.
import plainNumber from 'utils/plainNumber';

__ = __context('DEX');

export { plainNumber };

export function units(value, decimals) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) throw new Error(__('Unknown token precision'));
  const text = plainNumber(value);
  if (!/^\d+(\.\d+)?$/.test(text)) throw new Error(__('Enter a positive decimal amount'));
  const [whole, fraction = ''] = text.split('.');
  if (fraction.length > decimals) throw new Error(__('Use at most %{decimals} decimal places', { decimals }));
  return BigInt(whole + fraction.padEnd(decimals, '0'));
}

export function validateOrder({ amount, price, from, to, quote, side }) {
  if (!from || !to || !quote) throw new Error(__('Select sending and receiving accounts'));
  if (String(from.token) !== (side === 'sell' ? quote : '0') ||
      String(to.token) !== (side === 'sell' ? '0' : quote)) throw new Error(__('Account tokens do not match this market'));
  const quoteAccount = side === 'sell' ? from : to;
  const decimals = Number(quoteAccount.decimals);
  const debit = units(amount, side === 'sell' ? decimals : 6);
  //the core reads the price with the token's own decimals
  const priceDecimals = (plainNumber(price).split('.')[1] || '').length;
  if (Number.isInteger(decimals) && priceDecimals > decimals) throw new Error(__('This token has %{decimals} decimal places, so the core only takes a price (%{token} per NXS) with at most %{decimals} decimals', { decimals, token: quoteAccount.ticker || quoteAccount.token_name || __('token') }));
  const rate = units(price, decimals);
  if (debit <= 0n || rate <= 0n) throw new Error(__('Amount and price must be greater than zero'));
  if (debit > units(from.balance, side === 'sell' ? decimals : 6)) throw new Error(__('Insufficient available balance'));
  const credit = side === 'sell' ? debit * 1000000n / rate : debit * rate / 1000000n;
  if (credit === 0n) throw new Error(__('Order is below the receiving token precision'));
  return { market: `NXS/${quote}`, amount, price, from: from.address, to: to.address };
}

export function readOrders(result) {
  if (Array.isArray(result?.orders)) return result.orders;
  if (!result || !Array.isArray(result.bids) || !Array.isArray(result.asks)) {
    throw new Error(__('The core returned an unsupported order book response'));
  }
  return [...result.bids, ...result.asks];
}

// Display the same rounded credit amount used by the core, without float math.
export function estimateReceive(amount, price, decimals, side) {
  const debit = units(amount, side === 'sell' ? decimals : 6);
  const rate = units(price, decimals);
  if (debit <= 0n || rate <= 0n) throw new Error(__('Amount and price must be greater than zero'));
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
