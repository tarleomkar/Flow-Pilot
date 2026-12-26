'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { useToast } from '@/components/toast-provider';
import { fetchCurrentUser } from '@/lib/auth-api';
import {
  completeMockCheckout,
  fetchCheckout,
  type CheckoutView,
} from '@/lib/billing-api';

const planLabel = (plan: CheckoutView['plan']): string =>
  plan === 'business' ? 'Business' : 'Pro';

const fieldClass =
  'mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none transition-colors focus:border-emerald-300 placeholder:text-zinc-500';

/**
 * Fake hosted checkout with display-only card fields.
 */
const CheckoutContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const checkoutId = searchParams.get('id');
  const [checkout, setCheckout] = useState<CheckoutView | null>(null);
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingOutcome, setPendingOutcome] = useState<
    'success' | 'failed' | null
  >(null);

  useEffect(() => {
    let cancelled = false;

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
        if (!checkoutId) {
          setError('Checkout session is missing');
          setIsLoading(false);
          return;
        }

        const session = await fetchCheckout(checkoutId);
        if (!cancelled) {
          setCheckout(session);
          setIsLoading(false);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Unable to load checkout',
          );
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [checkoutId, router]);

  const handleComplete = async (outcome: 'success' | 'failed') => {
    if (!checkoutId) {
      return;
    }

    setPendingOutcome(outcome);
    setError(null);

    try {
      await completeMockCheckout(checkoutId, outcome);
      if (outcome === 'success') {
        toast.success('Payment successful');
      } else {
        toast.error('Payment failed');
      }
      router.push('/billing');
    } catch (completeError) {
      const message =
        completeError instanceof Error
          ? completeError.message
          : 'Unable to complete checkout';
      setError(message);
      toast.error(message);
    } finally {
      setPendingOutcome(null);
    }
  };

  const handlePay = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleComplete('success');
  };

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <p className="text-zinc-400">Loading checkout…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-center text-sm font-medium uppercase tracking-[0.18em] text-emerald-300">
        Checkout
      </p>
      <h1 className="mt-3 text-center text-3xl font-semibold tracking-tight">
        FlowPilot
      </h1>
      {error ? <p className="mt-4 text-center text-sm text-red-400">{error}</p> : null}
      {checkout ? (
        <form
          onSubmit={handlePay}
          className="mt-8 rounded-3xl border border-white/10 bg-zinc-900 p-6 shadow-xl"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
            Test mode
          </p>
          <p className="mt-3 text-lg font-semibold">
            {planLabel(checkout.plan)} plan - ${checkout.priceMonthlyUsd} / month
          </p>
          <label className="mt-6 block text-sm font-medium text-zinc-300">
            Card number
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Gateway test card"
              value={cardNumber}
              onChange={(event) => {
                setCardNumber(event.target.value);
              }}
              className={fieldClass}
            />
          </label>
          <label className="mt-4 block text-sm font-medium text-zinc-300">
            Expiry
            <input
              type="text"
              autoComplete="off"
              placeholder="MM / YY"
              value={expiry}
              onChange={(event) => {
                setExpiry(event.target.value);
              }}
              className={fieldClass}
            />
          </label>
          <label className="mt-4 block text-sm font-medium text-zinc-300">
            CVC
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="123"
              value={cvc}
              onChange={(event) => {
                setCvc(event.target.value);
              }}
              className={fieldClass}
            />
          </label>
          <button
            type="submit"
            disabled={checkout.status !== 'pending' || pendingOutcome !== null}
            className="mt-6 w-full rounded-full bg-white px-4 py-2.5 text-sm font-medium text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
          >
            {pendingOutcome === 'success' ? 'Paying…' : 'Pay (test)'}
          </button>
          <button
            type="button"
            disabled={pendingOutcome !== null}
            onClick={() => {
              router.push('/billing');
            }}
            className="mt-3 w-full rounded-full border border-white/20 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 disabled:opacity-50"
          >
            Cancel
          </button>
          <p className="mt-4 text-sm text-zinc-400">
            Stand-in for the gateway&apos;s hosted page.
          </p>
          {checkout.status === 'pending' ? (
            <button
              type="button"
              disabled={pendingOutcome !== null}
              onClick={() => {
                void handleComplete('failed');
              }}
              className="mt-3 text-sm text-zinc-400 underline disabled:opacity-50"
            >
              {pendingOutcome === 'failed'
                ? 'Simulating failure…'
                : 'Simulate failure'}
            </button>
          ) : (
            <p className="mt-3 text-sm text-zinc-400">
              This checkout is already {checkout.status}.
            </p>
          )}
        </form>
      ) : null}
    </main>
  );
};

/**
 * Checkout route wrapped in Suspense for search params.
 */
export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-md flex-1 px-4 py-10 sm:px-6 sm:py-16">
          <p className="text-zinc-400">Loading checkout…</p>
        </main>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
