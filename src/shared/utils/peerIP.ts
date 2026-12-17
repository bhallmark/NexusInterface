import { isIP } from 'net';

//IPv4 with or without port, bare IPv6 and bracketed IPv6 endpoints
export default function peerIP(address: unknown) {
  if (typeof address !== 'string') return '';
  if (address.startsWith('[')) return address.slice(1, address.indexOf(']'));
  return isIP(address) ? address : address.split(':')[0];
}
