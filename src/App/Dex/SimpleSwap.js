import Button from 'components/Button';
import Icon from 'components/Icon';
import NewAccountModal from 'components/NewAccountModal';
import { openModal } from 'lib/ui';
import swapIcon from 'icons/swap.svg';
import { plainNumber } from './model';

__ = __context('DEX');

const maxChips = 6;

const amountText = (n) => Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 6 }) : '-';

//offers we can take whole: they want what we pay and give what we want
export function takeableOffers(orders, { fromToken, toToken, genesis, mine }) {
  return orders
    .filter((o) => String(o.order?.token) === fromToken && String(o.contract?.token) === toToken && o.txid)
    .filter((o) => o.owner !== genesis && !mine.some((m) => m.txid === o.txid))
    .map((o) => ({ order: o, pay: Number(o.order.amount), get: Number(o.contract.amount) }))
    .filter((o) => o.pay > 0 && o.get > 0)
    .map((o) => ({ ...o, rate: o.get / o.pay }))
    .sort((a, b) => b.rate - a.rate || b.pay - a.pay);
}

//best priced offer that fits the typed amount (or the balance when nothing is typed), biggest of equal price
export function pickOffer(offers, amount, balance = Infinity) {
  if (!offers.length) return null;
  if (!(amount > 0)) return offers.find((o) => o.pay <= balance) || offers[0];
  return offers.find((o) => o.pay <= amount) || null;
}

export default function SimpleSwap({
  orders, mine, genesis, quote, symbol, side, setSide, amount, setAmount,
  picked, setPicked, from, to, fromAccounts, toAccounts, setFrom, setTo,
  busy, updated, feedError, execute, offerOwnPrice,
}) {
  const fromToken = side === 'buy' ? '0' : quote;
  const toToken = side === 'buy' ? quote : '0';
  const payName = side === 'buy' ? 'NXS' : symbol;
  const getName = side === 'buy' ? symbol : 'NXS';
  const offers = quote ? takeableOffers(orders, { fromToken, toToken, genesis, mine }) : [];
  const typed = Number(amount);
  const balance = Number(from?.balance) || 0;
  const chosen = offers.find((o) => o.order.txid === picked) || pickOffer(offers, typed, balance);
  const tooBig = chosen && chosen.pay > balance;
  const smaller = chosen && typed > 0 && chosen.pay < typed;
  const nothingFits = offers.length > 0 && typed > 0 && !chosen;

  let action = null;
  if (!quote) action = __('Pick a market above');
  else if (!from) action = __('No %{token} account to pay from', { token: payName });
  else if (!to) action = __('No %{token} account to receive into', { token: getName });
  else if (!chosen) action = offers.length ? __('No offer fits this amount') : __('No offers to take yet');
  else if (feedError) action = __('Market offline');
  else if (tooBig) action = __('Not enough %{token} for this offer', { token: payName });

  return <section className="ticket simple-swap">
    <div className="panel-heading"><h2><Icon className="heading-icon" icon={swapIcon} />{__('Swap')}</h2>
      {quote && <span className={`status ${!feedError && updated ? 'connected' : ''}`} role="status">{feedError ? __('Market offline') : !updated ? __('Connecting...') : `\u25cf ${__('Connected market')}`}</span>}</div>
    <div className="swap-body">
      <div className="swap-box">
        <div className="swap-box-head"><span>{__('You pay')}</span>{from && <button type="button" className="swap-max" disabled={busy || !balance} onClick={() => { setPicked(''); setAmount(plainNumber(from.balance)); }}>{__('Balance')}: {amountText(balance)}</button>}</div>
        <div className="swap-amount">
          <input inputMode="decimal" placeholder="0.00" value={amount} disabled={busy || !quote} aria-label={__('You pay')} onChange={(e) => { setPicked(''); setAmount(e.target.value); }} />
          <span className="swap-token">{payName || '-'}</span>
        </div>
      </div>
      <div className="swap-flip-row"><button type="button" className="swap-flip" title={__('Swap direction')} aria-label={__('Swap direction')} disabled={busy || !quote} onClick={() => setSide(side === 'buy' ? 'sell' : 'buy')}><Icon icon={swapIcon} /></button></div>
      <div className="swap-box">
        <div className="swap-box-head"><span>{__('You get')}</span>{chosen && <span>1 NXS = {amountText(side === 'buy' ? chosen.rate : 1 / chosen.rate)} {symbol}</span>}</div>
        <div className="swap-amount"><strong>{chosen ? amountText(chosen.get) : '0.00'}</strong><span className="swap-token">{getName || '-'}</span></div>
      </div>

      {offers.length > 1 && <div className="swap-chips" aria-label={__('Offers')}>
        <small>{__('Offers are taken whole. Other sizes')}:</small>
        {offers.slice(0, maxChips).map((o) => <button type="button" key={o.order.txid} disabled={busy} aria-pressed={chosen?.order.txid === o.order.txid} onClick={() => { setPicked(o.order.txid); setAmount(plainNumber(o.pay)); }}>{amountText(o.pay)} {payName}</button>)}
      </div>}
      {smaller && <small className="trade-note">{__('The best offer that fits is smaller than your amount: you pay %{pay} %{token}.', { pay: amountText(chosen.pay), token: payName })}</small>}
      {nothingFits && <small className="trade-note">{__('Every offer is bigger than %{amount} %{token}. Pick a size above or offer your own price.', { amount: amountText(typed), token: payName })}</small>}

      {(fromAccounts.length > 1 || toAccounts.length > 1) && <div className="swap-accounts">
        {fromAccounts.length > 1 && <label>{__('Pay from')}<select value={from?.address || ''} disabled={busy} onChange={(e) => setFrom(e.target.value)}>{fromAccounts.map((a) => <option key={a.address} value={a.address}>{a.name || a.address} ({a.balance} {payName})</option>)}</select></label>}
        {toAccounts.length > 1 && <label>{__('Receive into')}<select value={to?.address || ''} disabled={busy} onChange={(e) => setTo(e.target.value)}>{toAccounts.map((a) => <option key={a.address} value={a.address}>{a.name || a.address}</option>)}</select></label>}
      </div>}
      {quote && !to && <Button type="button" className="swap-create" onClick={() => openModal(NewAccountModal, toToken === '0' ? { tokenName: 'NXS' } : { tokenAddress: toToken })}>{__('Create a %{token} account', { token: getName })}</Button>}

      <Button type="button" skin="filled-primary" className="submit" disabled={busy || !!action} onClick={() => execute(chosen.order)}>
        {busy ? __('Processing...') : action || __('Swap %{pay} %{payToken} for %{get} %{getToken}', { pay: amountText(chosen.pay), payToken: payName, get: amountText(chosen.get), getToken: getName })}
      </Button>
      {quote && <button type="button" className="swap-own" disabled={busy} onClick={() => offerOwnPrice(typed > 0 ? amount : '', chosen ? (side === 'buy' ? chosen.rate : 1 / chosen.rate) : null)}>{__('Or offer your own price')}</button>}
      <small className="trade-note">{__('A swap takes one open offer in full. Keep some NXS for network fees.')}</small>
    </div>
  </section>;
}
