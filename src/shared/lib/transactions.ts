import { atom } from 'jotai';
import { callAPI, Contract, Transaction, ContractOP } from 'lib/api';
import { store, subscribeWithPrevious } from 'lib/store';
import {
  userGenesisAtom,
  loggedInAtom,
  profileStatusQuery,
  txCountAtom,
} from './session';
import jotaiQuery from 'utils/jotaiQuery';
import { showDesktopNotif } from 'utils/misc';
import { formatNumber } from 'lib/intl';
import { showNotification } from 'lib/ui';
import { openErrorDialog } from 'lib/dialog';
import { txNotesAtom } from 'lib/txNotes';
import TokenName from 'components/TokenName';

const isConfirmed = (tx: Transaction) => !!tx.confirmations;

export const txCountPerPage = 10;

interface BalanceChange {
  ticker?: string;
  token: string;
  amount: number;
}

type TimeSpan = 'week' | 'month' | 'year';

export const getBalanceChanges = (tx: Transaction) =>
  tx.contracts
    ? tx.contracts.reduce((changes, contract) => {
        const sign = getDeltaSign(contract);
        if (sign && contract.amount) {
          let change = changes.find(
            contract.ticker
              ? (change) => change.ticker === contract.ticker
              : (change) => change.token === contract.token
          );
          if (change) {
            change.amount =
              change.amount + (sign === '-' ? -1 : 1) * contract.amount;
          } else {
            change = {
              ticker: contract.ticker,
              token: contract.token,
              amount: (sign === '-' ? -1 : 1) * contract.amount,
            };
            changes.push(change);
          }
        }
        return changes;
      }, [] as BalanceChange[])
    : ([] as BalanceChange[]);

const getThresholdDate = (timeSpan: TimeSpan) => {
  const now = new Date();
  switch (timeSpan) {
    case 'week':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    case 'month':
      return new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
    case 'year':
      return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    default:
      return null;
  }
};

const maxNoteMatches = 20;

function txidsWithNote(text: string) {
  const genesis = store.get(userGenesisAtom);
  const own = (genesis && store.get(txNotesAtom)[genesis]) || {};
  const needle = text.toLowerCase();
  return Object.entries(own)
    .filter(([txid, note]) => /^[0-9a-f]+$/i.test(txid) && note.toLowerCase().includes(needle))
    .slice(0, maxNoteMatches)
    .map(([txid]) => txid);
}

function buildQuery({
  addressQuery,
  operation,
  timeSpan,
}: {
  addressQuery?: string;
  operation: ContractOP | null;
  timeSpan: TimeSpan | null;
}) {
  const queries = [];
  if (timeSpan) {
    const pastDate = getThresholdDate(timeSpan);
    if (pastDate) {
      queries.push(`results.timestamp>${pastDate.getTime() / 1000}`);
    }
  }
  if (operation) {
    queries.push(`results.contracts.OP=${operation}`);
  }
  if (addressQuery) {
    if (addressQuery === '0') {
      queries.push(`results.contracts.token=0`);
    } else {
      const buildAddressQuery = (field: string) =>
        `results.contracts.${field}=*${addressQuery}*`;
      //the core takes only address-like text in a filter, other words are searched in the notes only
      const addressLike = /^[A-Za-z0-9]+$/.test(addressQuery);
      const addressQueries = addressLike
        ? [
            buildAddressQuery('token'),
            buildAddressQuery('from.address'),
            buildAddressQuery('to.address'),
            buildAddressQuery('recipient.address'),
            buildAddressQuery('address'),
          ]
        : [];
      //private notes live only here, so matching notes add their transaction ids
      addressQueries.push(
        ...txidsWithNote(addressQuery).map((txid) => `results.txid=${txid}`)
      );
      queries.push(
        addressQueries.length
          ? `(${addressQueries.join(' OR ')})`
          : `results.txid=0`
      );
    }
  }

  return queries.join(' AND ') || undefined;
}

export const getDeltaSign = (contract: Contract) => {
  switch (contract.OP) {
    case 'CREDIT':
    case 'COINBASE':
    case 'TRUST':
    case 'GENESIS':
    case 'TRUSTPOOL':
    case 'GENESISPOOL':
    case 'MIGRATE':
      return '+';

    case 'DEBIT':
    case 'FEE':
    case 'LEGACY':
      return '-';

    default:
      return '';
  }
};

export function prepareTransactions() {
  //page and filters belong to the user who set them
  //a failed status poll or a restart briefly clears the genesis, only another user resets them
  let filtersGenesis: string | undefined;
  subscribeWithPrevious(userGenesisAtom, (genesis) => {
    if (!genesis) return;
    if (filtersGenesis && genesis !== filtersGenesis) {
      store.set(addressQueryAtom, '');
      store.set(operationAtom, null);
      store.set(timeSpanAtom, null);
      store.set(pageAtom, 1);
    }
    filtersGenesis = genesis;
  });
  subscribeWithPrevious(
    profileStatusQuery.valueAtom,
    async (profileStatus, lastProfileStatus) => {
      const justLoggedIn = !lastProfileStatus?.genesis;
      const justSwitched =
        profileStatus?.genesis !== lastProfileStatus?.genesis;

      if (!justLoggedIn && !justSwitched) {
        const txCount = profileStatus?.transactions;
        const oldTxCount = lastProfileStatus?.transactions;
        if (
          typeof txCount === 'number' &&
          typeof oldTxCount === 'number' &&
          txCount > oldTxCount
        ) {
          const transactions = await callAPI('profiles/transactions/master', {
            verbose: 'summary',
            limit: txCount - oldTxCount,
          });

          for (const tx of transactions) {
            const changes = getBalanceChanges(tx);
            if (changes.length) {
              const changeLines = changes.map(
                (change) =>
                  `${change.amount >= 0 ? '+' : ''}${formatNumber(
                    change.amount,
                    6
                  )} ${TokenName.from({ contract: change })}`
              );
              showDesktopNotif(__('New transaction'), changeLines.join(' \n'));
              showNotification(
                `${__('New transaction')}: ${changeLines.join(' | ')}`,
                'success'
              );
            }
          }
        }
      }
    }
  );
}

export const pageAtom = atom(1);

//changing a filter goes back to page 1, a later page may not exist for the new filter
function filterAtom<T>(initialValue: T) {
  const valueAtom = atom(initialValue);
  return atom(
    (get) => get(valueAtom),
    (_get, set, value: T) => {
      set(valueAtom, value);
      set(pageAtom, 1);
    }
  );
}

export const addressQueryAtom = filterAtom('');
export const operationAtom = filterAtom<ContractOP | null>(null);
export const timeSpanAtom = filterAtom<TimeSpan | null>(null);

export const transactionsQuery = jotaiQuery<Transaction[]>({
  condition: (get) => get(loggedInAtom),
  getQueryConfig: (get) => {
    const page = get(pageAtom);
    const addressQuery = get(addressQueryAtom);
    const operation = get(operationAtom);
    const timeSpan = get(timeSpanAtom);
    const genesis = get(userGenesisAtom);

    return {
      queryKey: [
        'transactions',
        { genesis, page, addressQuery, operation, timeSpan },
      ],
      queryFn: async () => {
        try {
          const where = buildQuery({ addressQuery, operation, timeSpan });
          const params = {
            verbose: 'summary',
            limit: txCountPerPage,
            // API page param is 0 based, while the page number on the UI is 1 based
            page: page - 1,
            where,
          };
          const transactions = await callAPI(
            'profiles/transactions/master',
            params
          );
          return transactions;
        } catch (err: any) {
          //-11 session gone or no answer at all: a core restart, the header and login handle it
          if (err?.code === -11 || (typeof err !== 'string' && !err?.code)) {
            throw err;
          }
          openErrorDialog({
            message: __('Error fetching transactions'),
            note:
              typeof err === 'string'
                ? err
                : err?.message || __('Unknown error'),
          });
          throw err;
        }
      },
      staleTime: 300000, // 5 minutes
      gcTime: 0,
      refetchInterval: ({ state: { data } }) =>
        data?.some((tx) => !isConfirmed(tx)) ? 5000 : false,
      refetchOnMount: 'always',
      refetchOnReconnect: 'always',
    };
  },
  refetchTriggers: [txCountAtom],
});

// Read every matching page without changing the visible list or its pagination.
export async function fetchAllTransactions({ signal, onProgress }: { signal?: AbortSignal; onProgress?: (count: number) => void } = {}) {
  const genesis = store.get(userGenesisAtom);
  if (!genesis) throw new Error(__('Please sign in before exporting transactions.'));
  const query = buildQuery({ addressQuery: store.get(addressQueryAtom), operation: store.get(operationAtom), timeSpan: store.get(timeSpanAtom) });
  const cutoff = `results.timestamp<${Math.floor(Date.now() / 1000) + 1}`;
  const where = query ? `(${query}) AND ${cutoff}` : cutoff;
  const result = [];
  const seen = new Set();
  const checkActive = () => {
    if (signal?.aborted) throw new Error(__('Transaction export cancelled.'));
    if (store.get(userGenesisAtom) !== genesis) {
      throw new Error(__('The active user changed. Please start the export again.'));
    }
  };
  for (let page = 0; ; page += 1) {
    checkActive();
    const batch = await callAPI('profiles/transactions/master', {
      verbose: 'summary', limit: txCountPerPage, page, where,
    });
    checkActive();
    if (!Array.isArray(batch)) throw new Error(__('Invalid transaction response.'));
    const previousCount = result.length;
    for (const tx of batch) {
      if (!tx.txid) throw new Error(__('A transaction is missing its ID.'));
      if (!seen.has(tx.txid)) {
        seen.add(tx.txid);
        result.push(tx);
      }
    }
    onProgress?.(result.length);
    if (batch.length < txCountPerPage) return result;
    if (result.length === previousCount) {
      throw new Error(__('Transaction pagination did not advance. Please retry the export.'));
    }
  }
}


export const updatePage = (page: number) => store.set(pageAtom, page);
export const loadTransactions = () => transactionsQuery.refetch();
/** Latest transactions for the overview, separate from the paged and filtered list */
export const recentTransactionsQuery = jotaiQuery<Transaction[]>({
  condition: (get) => get(loggedInAtom),
  getQueryConfig: (get) => ({
    queryKey: ['recentTransactions', get(userGenesisAtom)],
    queryFn: () =>
      callAPI('profiles/transactions/master', {
        verbose: 'summary',
        limit: 5,
      }),
    staleTime: 300000,
    refetchOnMount: 'always',
    refetchInterval: ({ state: { data } }) =>
      data?.some((tx) => !isConfirmed(tx)) ? 5000 : false,
  }),
  refetchTriggers: [txCountAtom],
});
