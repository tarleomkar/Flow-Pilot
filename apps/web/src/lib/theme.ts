const DARK_SHELL_PATHS = new Set([
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
]);

/**
 * Returns whether the current route uses the dark marketing shell.
 *
 * @param pathname - Current Next.js pathname.
 * @returns True for the landing and auth pages.
 */
export const isDarkShellPath = (pathname: string): boolean =>
  DARK_SHELL_PATHS.has(pathname);
