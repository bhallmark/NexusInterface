import { useState } from 'react';
import styled from '@emotion/styled';
import Button from 'components/Button';
import TransactionDetailsModal from 'components/TransactionDetailsModal';
import { callAPI } from 'lib/api';
import { confirm, confirmPin, openErrorDialog, openSuccessDialog } from 'lib/dialog';
import { formatDateTime, formatNumber, formatRelativeTime } from 'lib/intl';
import { openModal } from 'lib/ui';
import { usePending, useRefreshPending, UnclaimedSend } from 'lib/pending';
import { accountsQuery } from 'lib/user';
import { activityPresentation } from '../Transactions/ModernHistory';

__ = __context('Pending');

const maxRows = 5;
const dateOptions: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };

const Panel = styled.section<{ floating?: boolean; embedded?: boolean }>(({ theme, floating, embedded }) => ({
  ...(floating
    ? { position: 'absolute', right: 16, bottom: 16, zIndex: 3, width: 380, maxWidth: 'calc(100% - 32px)', boxShadow: '0 2px 12px rgba(0,0,0,.4)' }
    : {}),
  ...(embedded
    ? {}
    : { padding: '12px 14px', borderRadius: 8, background: theme.lower(theme.background, 0.3), border: `1px solid ${theme.mixer(0.2)}` }),
  color: theme.foreground,
  fontSize: 13,
  '> h2': { margin: '0 0 8px', fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, ...(embedded ? { padding: '10px 16px 0', textTransform: 'uppercase', letterSpacing: 1, fontSize: 13 } : {}) },
  '.toggle': { marginLeft: 'auto', fontSize: 12, fontWeight: 400 },
  ul: { listStyle: 'none', margin: 0, padding: embedded ? '4px 16px 12px' : 0, display: 'grid', gap: embedded ? '8px 24px' : 8, ...(embedded ? { gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' } : {}) },
  li: { display: 'grid', gridTemplateColumns: '1fr auto', gap: '2px 10px', alignItems: 'center' },
  '.pp-main': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' },
  '.pp-sub': { gridColumn: '1 / 2', fontSize: 12, color: theme.mixer(0.65) },
  '.pp-late': { color: theme.danger },
  '.pp-actions': { gridRow: '1 / 3', gridColumn: '2 / 3' },
  //map overview has a fixed height: keep the strip to one line per payment
  ...(embedded
    ? {
        //the map overview styles .panel as a column, this has to win
        '&&&': { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 16, padding: '8px 16px' },
        '> h2': { margin: 0, padding: 0, flexShrink: 0, textAlign: 'left', textTransform: 'uppercase', letterSpacing: 1, fontSize: 13 },
        '.toggle': { flexShrink: 0, fontSize: 12 },
        ul: { flex: '1 1 auto', minWidth: 0, listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4, maxHeight: 64, overflowY: 'auto' },
        li: { display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 },
        '.pp-main': { flexShrink: 0, cursor: 'pointer' },
        '.pp-sub': { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
        '.pp-sub > div': { display: 'inline', marginRight: 10 },
        '.pp-actions': { flexShrink: 0 },
      }
    : {}),
}));

const shortAddress = (address: string) =>
  address.length > 16 ? `${address.slice(0, 6)}...${address.slice(-6)}` : address;

async function takeBack(send: UnclaimedSend, refresh: () => void) {
  const ok = await confirm({
    question: __('Take back this payment?'),
    note: __('%{amount} %{ticker} to %{to} was not claimed in time. Taking it back returns it to your account.', {
      amount: formatNumber(send.amount - send.claimed, 6),
      ticker: send.ticker,
      to: send.toName || shortAddress(send.to),
    }),
  });
  if (!ok) return;
  const pin = await confirmPin();
  if (!pin) return;
  try {
    await callAPI('finance/void/transaction', { pin, txid: send.txid });
    openSuccessDialog({ message: __('Payment taken back. It shows in your balance after the next block.') });
    accountsQuery.refetch();
    refresh();
  } catch (err: any) {
    openErrorDialog({ message: __('Could not take the payment back'), note: err?.message || String(err) });
  }
}

function SendRow({ send, refresh, unconfirmed }: { send: UnclaimedSend; refresh: () => void; unconfirmed?: boolean }) {
  const now = Date.now() / 1000;
  const expired = send.expiresAt !== null && send.expiresAt <= now;
  const open = () => openModal(TransactionDetailsModal, { txid: send.txid });
  return (
    <li>
      <div className="pp-main" role="button" tabIndex={0} onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
        {__('Sent %{amount} %{ticker} to %{to}', {
          amount: formatNumber(send.amount - send.claimed, 6),
          ticker: send.ticker,
          to: send.toName || shortAddress(send.to),
        })}
      </div>
      <div className={`pp-sub ${expired ? 'pp-late' : ''}`}>
        {unconfirmed && (
          <div>
            {__('Waiting for the first confirmation (%{time})', {
              time: formatRelativeTime(send.timestamp * 1000),
            })}
          </div>
        )}
        {send.expiresAt === null
          ? __('Not claimed yet, no time limit')
          : expired
          ? __('Not claimed in time, you can take it back')
          : __('Not claimed yet, they can claim until %{date} (%{left})', {
              date: formatDateTime(send.expiresAt * 1000, dateOptions),
              left: formatRelativeTime(send.expiresAt * 1000),
            })}
      </div>
      {expired && (
        <div className="pp-actions">
          <Button skin="primary" fitHeight onClick={() => takeBack(send, refresh)}>
            {__('Take back')}
          </Button>
        </div>
      )}
    </li>
  );
}

//embedded = drawn inside a card of the page (map overview), without its own frame
export default function PendingPanel({ floating, embedded }: { floating?: boolean; embedded?: boolean }) {
  const { data } = usePending();
  const refresh = useRefreshPending();
  const [open, setOpen] = useState(true);
  if (!data) return null;
  const { unclaimed } = data;
  //a send that is not in a block yet shows once, in its unclaimed row
  const waitingSends = new Set(unclaimed.map((send) => send.txid));
  const unconfirmed = data.unconfirmed.filter((tx) => !waitingSends.has(tx.txid));
  const unconfirmedIds = new Set(data.unconfirmed.map((tx) => tx.txid));
  const total = unclaimed.length + unconfirmed.length;
  if (!total) return null;
  const toggle = (
    <Button skin="hyperlink" className="toggle" onClick={() => setOpen(!open)}>
      {open ? __('Hide') : __('Show')}
    </Button>
  );
  return (
    <Panel floating={floating} embedded={embedded} className={embedded ? 'panel pending-strip' : undefined} aria-label={__('Waiting')}>
      <h2>
        {__('Waiting (%{count})', { count: total })}
        {!embedded && toggle}
      </h2>
      {open && (
        <ul>
          {unconfirmed.slice(0, maxRows).map((tx) => (
            <li key={tx.txid}>
              <div className="pp-main" role="button" tabIndex={0} onClick={() => openModal(TransactionDetailsModal, { txid: tx.txid })}>
                {activityPresentation({ OP: tx.op }, tx.op).label}
                {tx.amount ? ` ${formatNumber(tx.amount, 6)} ${tx.ticker || 'NXS'}` : ''}
              </div>
              <div className="pp-sub">
                {__('Waiting for the first confirmation (%{time})', {
                  time: formatRelativeTime(tx.timestamp * 1000),
                })}
              </div>
            </li>
          ))}
          {unclaimed
            .slice()
            .sort((a, b) => (a.expiresAt ?? Infinity) - (b.expiresAt ?? Infinity))
            .slice(0, maxRows)
            .map((send) => (
              <SendRow key={`${send.txid}:${send.to}`} send={send} refresh={refresh} unconfirmed={unconfirmedIds.has(send.txid)} />
            ))}
        </ul>
      )}
      {embedded && <span style={{ marginLeft: 'auto' }}>{toggle}</span>}
    </Panel>
  );
}
