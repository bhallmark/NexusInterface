import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import { tryParsingJson } from 'utils/json';

//daily NXS price in USD, CoinPaprika's free plan gives the last 365 days
const localStorageKey = 'nxsPriceHistory';
const refreshMs = 6 * 3600 * 1000;
const historyDays = 364;

type Prices = Record<string, number>;

const dayKey = (time: number) => new Date(time).toISOString().slice(0, 10);

export async function fetchPriceHistory(): Promise<Prices> {
  const cached = tryParsingJson(localStorage.getItem(localStorageKey) || '');
  if (cached?.prices && Date.now() - cached.fetchedAt < refreshMs) {
    return cached.prices;
  }
  const start = dayKey(Date.now() - historyDays * 86400000);
  const { data } = await axios.get(
    `https://api.coinpaprika.com/v1/tickers/nxs-nexus/historical?start=${start}&interval=1d&limit=5000`,
    { timeout: 20000 }
  );
  if (!Array.isArray(data)) throw new Error('Invalid price history');
  const prices: Prices = { ...(cached?.prices || {}) };
  data.forEach((row: any) => {
    const price = Number(row?.price);
    if (row?.timestamp && Number.isFinite(price) && price > 0) {
      prices[String(row.timestamp).slice(0, 10)] = price;
    }
  });
  localStorage.setItem(
    localStorageKey,
    JSON.stringify({ fetchedAt: Date.now(), prices })
  );
  return prices;
}

/** USD price of one NXS on the day of a unix time, undefined when unknown */
export function priceAt(prices: Prices | undefined, unixTime: number) {
  if (!prices) return undefined;
  const price = prices[dayKey(unixTime * 1000)];
  if (price !== undefined) return price;
  //today's row comes the next day, so the last 2 days take the newest price
  if (Date.now() / 1000 - unixTime < 2 * 86400) {
    const last = Object.keys(prices).sort().pop();
    return last ? prices[last] : undefined;
  }
  return undefined;
}

export function usePriceHistory() {
  return useQuery({
    queryKey: ['nxsPriceHistory'],
    queryFn: fetchPriceHistory,
    staleTime: refreshMs,
    retry: 1,
  }).data;
}

/** USD value of a NXS amount on the day of the transaction */
export function valueAt(
  prices: Prices | undefined,
  unixTime: number,
  amount: number,
  isNxs: boolean
) {
  if (!isNxs || !Number.isFinite(amount)) return undefined;
  const price = priceAt(prices, unixTime);
  return price === undefined ? undefined : amount * price;
}
