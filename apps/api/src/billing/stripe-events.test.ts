import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mapStripeEvent } from './stripe-events.js';

describe('Stripe event mapping', () => {
  it('maps a completed checkout to payment.succeeded', () => {
    const event = mapStripeEvent({
      id: 'evt_checkout',
      type: 'checkout.session.completed',
      data: {
        object: {
          client_reference_id: 'user_1',
          customer: 'cus_1',
          subscription: 'sub_1',
          metadata: {
            userId: 'user_1',
            plan: 'pro',
            checkoutId: 'chk_1',
          },
        },
      },
    });

    assert.equal(event?.type, 'payment.succeeded');
    assert.equal(event?.plan, 'pro');
    assert.equal(event?.stripeSubscriptionId, 'sub_1');
  });

  it('maps a failed invoice to payment.failed', () => {
    const event = mapStripeEvent({
      id: 'evt_fail',
      type: 'invoice.payment_failed',
      data: {
        object: {
          customer: 'cus_1',
          subscription: 'sub_1',
          metadata: { userId: 'user_1' },
        },
      },
    });

    assert.equal(event?.type, 'payment.failed');
    assert.equal(event?.userId, 'user_1');
  });

  it('maps a failed invoice without metadata by customer id', () => {
    const event = mapStripeEvent({
      id: 'evt_fail_customer',
      type: 'invoice.payment_failed',
      data: {
        object: {
          customer: 'cus_1',
          parent: {
            subscription_details: {
              subscription: 'sub_1',
            },
          },
        },
      },
    });

    assert.equal(event?.type, 'payment.failed');
    assert.equal(event?.userId, '');
    assert.equal(event?.stripeCustomerId, 'cus_1');
    assert.equal(event?.stripeSubscriptionId, 'sub_1');
  });

  it('ignores unrelated Stripe events', () => {
    const event = mapStripeEvent({
      id: 'evt_ping',
      type: 'ping',
      data: { object: {} },
    });

    assert.equal(event, null);
  });
});
