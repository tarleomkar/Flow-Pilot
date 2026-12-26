import { AuthGuard } from '@/components/auth-guard';

/**
 * Requires an admin session for the admin panel.
 */
export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return <AuthGuard requireAdmin>{children}</AuthGuard>;
}
