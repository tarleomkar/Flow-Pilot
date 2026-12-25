/**
 * Operational error with an HTTP status code.
 */
export class AppError extends Error {
  public readonly statusCode: number;

  /**
   * @param message - Safe message returned to the client.
   * @param statusCode - HTTP status code.
   */
  public constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}
