import { AuthGuard } from '@/components/auth-guard';

/**
 * Requires a signed-in session for billing and checkout.
 */
export default function BillingLayout({ children }: LayoutProps<'/billing'>) {
  return <AuthGuard>{children}</AuthGuard>;
}
