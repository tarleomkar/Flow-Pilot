import type { ReactNode } from 'react';
import { AuthGuard } from '@/components/auth-guard';

/**
 * Requires a signed-in session for website audit reports.
 */
export default function WebsitesLayout({ children }: { children: ReactNode }) {
  return <AuthGuard>{children}</AuthGuard>;
}
