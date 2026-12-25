import { createHmac, timingSafeEqual } from 'node:crypto';

const SIGNATURE_PREFIX = 'sha256=';

/**
 * Signs a raw webhook body with HMAC SHA-256.
 *
 * @param rawBody - Exact request body bytes or string.
 * @param secret - Shared webhook secret.
 * @returns Header value in `sha256=<hex>` form.
 */
export const signWebhookPayload = (
  rawBody: string | Buffer,
  secret: string,
): string => {
  const digest = createHmac('sha256', secret).update(rawBody).digest('hex');
  return `${SIGNATURE_PREFIX}${digest}`;
};

/**
 * Verifies a webhook signature with a timing-safe compare.
 *
 * @param rawBody - Exact request body bytes or string.
 * @param signatureHeader - Value of `x-flowpilot-signature`.
 * @param secret - Shared webhook secret.
 * @returns True when the signature matches.
 */
export const verifyWebhookSignature = (
  rawBody: string | Buffer,
  signatureHeader: string | undefined,
  secret: string,
): boolean => {
  if (!signatureHeader?.startsWith(SIGNATURE_PREFIX)) {
    return false;
  }

  const expected = signWebhookPayload(rawBody, secret);
  const actualBuffer = Buffer.from(signatureHeader);
  const expectedBuffer = Buffer.from(expected);

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualBuffer, expectedBuffer);
};
