import axios from 'axios';

//only plain request options, a module must not pick socketPath, proxy or agents
const allowedConfigKeys = [
  'method',
  'headers',
  'data',
  'params',
  'timeout',
  'responseType',
  'auth',
];

export async function proxyRequest(url, config) {
  const parsed = new URL(String(url));
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are allowed');
  }
  const safeConfig = {};
  for (const key of allowedConfigKeys) {
    if (config && config[key] !== undefined) safeConfig[key] = config[key];
  }
  const { data, status, statusText, headers } = await axios(
    parsed.toString(),
    safeConfig
  );
  return { data, status, statusText, headers };
}
