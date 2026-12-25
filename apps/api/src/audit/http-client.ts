import {
  CRAWLER_USER_AGENT,
  CRAWL_TIMEOUT_MS,
  MAX_HTML_BYTES,
} from './constants.js';
import type { FetchedResource } from './types.js';
import { assertPublicHostname, normalizeWebsiteUrl } from './url-validation.js';

/**
 * Reads a response body up to the crawler size cap.
 *
 * @param response - Fetch response.
 * @returns Body text and byte length.
 */
const readBody = async (
  response: Response,
): Promise<{ body: string; bytes: number }> => {
  const buffer = Buffer.from(await response.arrayBuffer());
  const bytes = buffer.byteLength;
  const sliced = bytes > MAX_HTML_BYTES ? buffer.subarray(0, MAX_HTML_BYTES) : buffer;
  return { body: sliced.toString('utf8'), bytes };
};

/**
 * Fetches a public URL with the FlowPilot crawler identity and timeout.
 *
 * @param url - Absolute URL.
 * @returns Fetch result. Network failures set `networkError`.
 */
export const fetchPublicResource = async (
  url: string,
): Promise<FetchedResource> => {
  const started = Date.now();

  try {
    const parsed = normalizeWebsiteUrl(url);
    await assertPublicHostname(parsed.hostname);

    const response = await fetch(parsed, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(CRAWL_TIMEOUT_MS),
      headers: {
        'User-Agent': CRAWLER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });

    const finalUrl = new URL(response.url);
    await assertPublicHostname(finalUrl.hostname);
    const { body, bytes } = await readBody(response);

    return {
      requestedUrl: parsed.toString(),
      finalUrl: finalUrl.toString(),
      status: response.status,
      ok: response.ok,
      elapsedMs: Date.now() - started,
      bytes,
      contentType: response.headers.get('content-type') ?? '',
      body,
      networkError: null,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Request failed';

    return {
      requestedUrl: url,
      finalUrl: url,
      status: 0,
      ok: false,
      elapsedMs: Date.now() - started,
      bytes: 0,
      contentType: '',
      body: '',
      networkError: message,
    };
  }
};
