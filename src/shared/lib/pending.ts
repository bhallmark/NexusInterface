import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import { callAPI } from 'lib/api';
import { loggedInAtom, txCountAtom, userGenesisAtom } from 'lib/session';

const lookBackDays = 90;
const sentLimit = 100;

export interface UnclaimedSend {
  txid: string;
  timestamp: number;
  to: string;
  toName?: string;
  amount: number;
  claimed: number;
  ticker: string;
  //unix time the recipient can claim until, null = no time limit
  expiresAt: number | null;
}

export interface Unconfirmed {
  txid: string;
  timestamp: number;
  op: string;
  amount?: number;
  ticker?: string;
}

//the core writes the claim window into the debit's conditions as "contract.timestamp + SECONDS"
export function expiresFromConditions(tx: any, contract: any) {
  const text = String(contract?.conditions || '');
  const match = text.match(/contract\.timestamp \+ (\d+)/);
  if (!match) return null;
  return Number(tx.timestamp) + Number(match[1]);
}

async function fetchPending() {
  const since = Math.floor(Date.now() / 1000) - lookBackDays * 86400;
  const [sent, recent] = await Promise.all([
    callAPI('profiles/transactions/master', {
      verbose: 'summary',
      limit: sentLimit,
      where: `results.contracts.OP=DEBIT AND results.timestamp>${since}`,
    }),
    callAPI('profiles/transactions/master', { verbose: 'summary', limit: 10 }),
  ]);
  const unclaimed: UnclaimedSend[] = [];
  (Array.isArray(sent) ? sent : []).forEach((tx: any) => {
    (tx.contracts || []).forEach((c: any) => {
      //no claimed field = the core runs in client mode and cannot tell
      if (c?.OP !== 'DEBIT' || c.claimed === undefined || c.exchange) return;
      const amount = Number(c.amount);
      const claimed = Number(c.claimed);
      if (!(amount > 0) || claimed >= amount) return;
      unclaimed.push({
        txid: tx.txid,
        timestamp: tx.timestamp,
        to: c.to?.address || c.to || '',
        toName: c.to?.name,
        amount,
        claimed,
        ticker: c.ticker || (c.token === '0' ? 'NXS' : ''),
        expiresAt: expiresFromConditions(tx, c),
      });
    });
  });
  const unconfirmed: Unconfirmed[] = (Array.isArray(recent) ? recent : [])
    .filter((tx: any) => !tx.confirmations)
    .map((tx: any) => {
      const c = tx.contracts?.[0];
      return {
        txid: tx.txid,
        timestamp: tx.timestamp,
        op: c?.OP || tx.type,
        amount: c?.amount,
        ticker: c?.ticker,
      };
    });
  return { unclaimed, unconfirmed };
}

export function usePending() {
  const loggedIn = useAtomValue(loggedInAtom);
  const genesis = useAtomValue(userGenesisAtom);
  const txCount = useAtomValue(txCountAtom);
  return useQuery({
    queryKey: ['pending', genesis, txCount],
    queryFn: fetchPending,
    enabled: loggedIn,
    refetchInterval: (query) =>
      query.state.data?.unconfirmed?.length ? 15000 : 120000,
    staleTime: 10000,
  });
}

export function useRefreshPending() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ['pending'] });
}
