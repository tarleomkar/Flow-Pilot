import dns from 'node:dns/promises';
import net from 'node:net';
import { AppError } from '../utils/app-error.js';
import { CRAWLER_USER_AGENT, CRAWL_TIMEOUT_MS } from './constants.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
]);

/**
 * Returns whether an IP address is loopback, private, or link-local.
 *
 * @param address - IPv4 or IPv6 address.
 * @returns True when the address must not be crawled.
 */
export const isPrivateAddress = (address: string): boolean => {
  const normalized = address.toLowerCase();

  if (normalized === '::1' || normalized === '0:0:0:0:0:0:0:1') {
    return true;
  }

  if (
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80:')
  ) {
    return true;
  }

  const ipv4Mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  const ipv4 = ipv4Mapped?.[1] ?? (net.isIP(normalized) === 4 ? normalized : null);

  if (!ipv4) {
    return false;
  }

  const octets = ipv4.split('.').map((part) => Number(part));
  const [first, second] = octets;

  if (first === undefined || second === undefined) {
    return true;
  }

  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 168) ||
    (first === 100 && second >= 64 && second <= 127)
  );
};

/**
 * Parses and normalizes a user-supplied website URL.
 *
 * @param rawUrl - URL or hostname from the client.
 * @returns Normalized URL.
 */
export const normalizeWebsiteUrl = (rawUrl: string): URL => {
  const trimmed = rawUrl.trim();

  if (!trimmed) {
    throw new AppError('Enter a website URL', 400);
  }

  const withScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;

  try {
    parsed = new URL(withScheme);
  } catch {
    throw new AppError('Enter a valid website URL', 400);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Only http and https URLs are allowed', 400);
  }

  if (!parsed.hostname) {
    throw new AppError('Enter a valid website URL', 400);
  }

  parsed.hash = '';
  parsed.username = '';
  parsed.password = '';
  parsed.hostname = parsed.hostname.toLowerCase();

  if (
    (parsed.protocol === 'http:' && parsed.port === '80') ||
    (parsed.protocol === 'https:' && parsed.port === '443')
  ) {
    parsed.port = '';
  }

  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }

  return parsed;
};

/**
 * Rejects hostnames that point at local or private networks.
 *
 * @param hostname - URL hostname.
 */
export const assertPublicHostname = async (hostname: string): Promise<void> => {
  const lowered = hostname.toLowerCase();

  if (
    BLOCKED_HOSTNAMES.has(lowered) ||
    lowered.endsWith('.localhost') ||
    lowered.endsWith('.local') ||
    lowered.endsWith('.internal')
  ) {
    throw new AppError('Enter a public website URL', 400);
  }

  if (net.isIP(lowered) !== 0) {
    if (isPrivateAddress(lowered)) {
      throw new AppError('Enter a public website URL', 400);
    }
    return;
  }

  let addresses: Array<{ address: string }>;

  try {
    addresses = await dns.lookup(lowered, { all: true });
  } catch {
    throw new AppError('Could not resolve this domain', 400);
  }

  if (addresses.length === 0) {
    throw new AppError('Could not resolve this domain', 400);
  }

  if (addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new AppError('Enter a public website URL', 400);
  }
};

/**
 * Makes a test request so only live public sites are saved.
 *
 * @param url - Normalized website URL.
 */
export const probeWebsiteUrl = async (url: URL): Promise<void> => {
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(CRAWL_TIMEOUT_MS),
      headers: {
        'User-Agent': CRAWLER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
    });

    const finalUrl = new URL(response.url);
    await assertPublicHostname(finalUrl.hostname);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new AppError('This website did not respond in time', 400);
    }

    throw new AppError('Could not reach this website', 400);
  }
};

/**
 * Validates format, DNS, public routing, and a live test request.
 *
 * @param rawUrl - URL from the client.
 * @returns Normalized URL string.
 */
export const validateWebsiteUrl = async (rawUrl: string): Promise<string> => {
  const parsed = normalizeWebsiteUrl(rawUrl);
  await assertPublicHostname(parsed.hostname);
  await probeWebsiteUrl(parsed);
  return parsed.toString();
};
