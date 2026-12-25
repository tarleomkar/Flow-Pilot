/**
 * Mock email sender. Reset links are written to the API console.
 *
 * @param to - Recipient email.
 * @param resetUrl - Single-use reset URL.
 */
export const sendPasswordResetEmail = async (
  to: string,
  resetUrl: string,
): Promise<void> => {
  console.log(`[mock-email] Password reset for ${to}: ${resetUrl}`);
};
