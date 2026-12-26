import { AuthGuard } from '@/components/auth-guard';

/**
 * Requires a signed-in session for the websites dashboard.
 */
export default function DashboardLayout({
  children,
}: LayoutProps<'/dashboard'>) {
  return <AuthGuard>{children}</AuthGuard>;
}
