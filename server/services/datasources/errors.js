/**
 * Custom error classes for exchange API errors
 */

// Custom error class for HTTP errors with status codes
export class HttpError extends Error {
  constructor(message, status, exchange) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.exchange = exchange;
  }
}