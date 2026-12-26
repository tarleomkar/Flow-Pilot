'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchCurrentUser } from '@/lib/auth-api';
import {
  cancelSubscription,
  fetchBillingProvider,
  fetchPlans,
  fetchSubscription,
  startCheckout,
  type PlanDefinition,
  type SubscriptionView,
} from '@/lib/billing-api';

const formatSchedule = (minutes: number): string => {
  if (minutes === 15) {
    return 'Every 15 min';
  }
  if (minutes === 60) {
    return 'Hourly';
  }
  return 'Daily';
};

/**
 * Plan picker and mock checkout entry point.
 */
export default function BillingPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionView | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingPlan, setPendingPlan] = useState<PlanDefinition['id'] | null>(
    null,
  );
  const [provider, setProvider] = useState<'mock' | 'stripe'>('mock');
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let refreshTimer: number | undefined;

    const load = async () => {
      try {
        const current = await fetchCurrentUser();
        if (cancelled) {
          return;
        }
        if (!current) {
          router.replace('/login');
          return;
        }

        const [catalog, currentSubscription, currentProvider] = await Promise.all([
          fetchPlans(),
          fetchSubscription(),
          fetchBillingProvider(),
        ]);

        if (!cancelled) {
          setPlans(catalog);
          setSubscription(currentSubscription);
          setProvider(currentProvider);
          setIsLoading(false);
        }

        const checkoutResult = new URLSearchParams(window.location.search).get(
          'checkout',
        );
        if (!cancelled && checkoutResult === 'success') {
          setCheckoutNotice('Payment received. Updating your plan…');
          refreshTimer = window.setTimeout(() => {
            void fetchSubscription().then((next) => {
              if (!cancelled) {
                setSubscription(next);
                setCheckoutNotice('Your plan is updated.');
              }
            });
          }, 1500);
        }
        if (!cancelled && checkoutResult === 'cancel') {
          setCheckoutNotice('Checkout was canceled.');
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Unable to load billing',
          );
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
      if (refreshTimer !== undefined) {
        window.clearTimeout(refreshTimer);
      }
    };
  }, [router]);

  const handleSelectPlan = async (plan: PlanDefinition['id']) => {
    setPendingPlan(plan);
    setError(null);

    try {
      const result = await startCheckout(plan);
      if (result.kind === 'checkout') {
        if (result.url) {
          window.location.assign(result.url);
          return;
        }
        router.push(`/billing/checkout?id=${result.checkoutId}`);
        return;
      }
      setSubscription(result.subscription);
    } catch (selectError) {
      setError(
        selectError instanceof Error
          ? selectError.message
          : 'Unable to start checkout',
      );
    } finally {
      setPendingPlan(null);
    }
  };

  const handleCancel = async () => {
    setPendingPlan('free');
    setError(null);

    try {
      const next = await cancelSubscription();
      setSubscription(next);
    } catch (cancelError) {
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : 'Unable to cancel subscription',
      );
    } finally {
      setPendingPlan(null);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-zinc-500">Loading plans…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Billing</h1>
      <p className="mt-2 text-zinc-600">
        {provider === 'stripe'
          ? 'Stripe test checkout. Use card 4242 4242 4242 4242. No real payment is taken.'
          : 'Mock checkout for the assessment. No real payment is taken.'}
      </p>
      {subscription ? (
        <p className="mt-4 text-sm text-zinc-700">
          Current plan: <strong>{subscription.plan}</strong> ({subscription.status}
          ). Effective limits: {subscription.effectivePlan}.
        </p>
      ) : null}
      {checkoutNotice ? (
        <p className="mt-4 text-sm text-zinc-700">{checkoutNotice}</p>
      ) : null}
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {plans.length === 0 ? (
        <p className="mt-8 text-zinc-500">No plans available.</p>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent =
              subscription?.plan === plan.id &&
              subscription.status === 'active';

            return (
              <section
                key={plan.id}
                className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
              >
                <h2 className="text-xl font-semibold">{plan.name}</h2>
                <p className="mt-2 text-3xl font-semibold">
                  ${plan.priceMonthlyUsd}
                  <span className="text-sm font-normal text-zinc-500">/mo</span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-zinc-600">
                  <li>
                    {plan.websiteLimit === null
                      ? 'Unlimited websites'
                      : `${plan.websiteLimit} website${plan.websiteLimit === 1 ? '' : 's'}`}
                  </li>
                  <li>{formatSchedule(plan.minScheduleMinutes)}</li>
                  <li>
                    {plan.aiSuggestions
                      ? 'AI suggestions'
                      : 'Audit report only'}
                  </li>
                </ul>
                <button
                  type="button"
                  disabled={isCurrent || pendingPlan !== null}
                  onClick={() => {
                    void handleSelectPlan(plan.id);
                  }}
                  className="mt-6 w-full rounded-full bg-zinc-950 px-4 py-2 text-sm text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {pendingPlan === plan.id
                    ? 'Working…'
                    : isCurrent
                      ? 'Current plan'
                      : plan.id === 'free'
                        ? 'Switch to Free'
                        : `Choose ${plan.name}`}
                </button>
              </section>
            );
          })}
        </div>
      )}
      {subscription && subscription.plan !== 'free' ? (
        <button
          type="button"
          disabled={pendingPlan !== null}
          onClick={() => {
            void handleCancel();
          }}
          className="mt-8 text-sm text-zinc-600 underline disabled:opacity-50"
        >
          Cancel subscription
        </button>
      ) : null}
    </main>
  );
}
