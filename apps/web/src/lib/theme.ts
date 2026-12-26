const DARK_SHELL_PATHS = new Set([
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/dashboard',
  '/billing',
  '/admin',
]);

/**
 * Returns whether the current route uses the dark shell.
 *
 * @param pathname - Current Next.js pathname.
 * @returns True for marketing, auth, and signed-in app pages.
 */
export const isDarkShellPath = (pathname: string): boolean =>
  DARK_SHELL_PATHS.has(pathname) ||
  pathname.startsWith('/billing/') ||
  pathname.startsWith('/websites/');
