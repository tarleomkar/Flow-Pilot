import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  signWebhookPayload,
  verifyWebhookSignature,
} from './webhook-signature.js';

const secret = 'test-billing-webhook-secret-at-least-32';

describe('webhook signature', () => {
  it('accepts a matching HMAC signature', () => {
    const rawBody = JSON.stringify({ id: 'evt_1', type: 'payment.succeeded' });
    const signature = signWebhookPayload(rawBody, secret);

    assert.equal(verifyWebhookSignature(rawBody, signature, secret), true);
  });

  it('rejects a tampered body', () => {
    const signature = signWebhookPayload('{"id":"evt_1"}', secret);

    assert.equal(
      verifyWebhookSignature('{"id":"evt_2"}', signature, secret),
      false,
    );
  });
});
