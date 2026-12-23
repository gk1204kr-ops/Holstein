import { ClientApiError } from '@holstein/shared-utils';

export function toFriendlyError(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (!error) return fallback;
  if (error instanceof ClientApiError) {
    if (error.isNetworkError) {
      return 'Unable to connect right now. Check your internet connection and retry.';
    }
    if (error.status === 401) {
      return 'Your session has expired. Please sign in again.';
    }
    if (error.status === 403) {
      return error.message || 'You do not have permission to perform this action.';
    }
    if (error.status >= 500) {
      return 'Service is temporarily unavailable. Please try again shortly.';
    }
    return error.message || fallback;
  }
  if (error instanceof Error) {
    const msg = error.message;
    if (/network|fetch|timeout|econn/i.test(msg)) {
      return 'Network request failed. Please check your connection.';
    }
    if (/https?:\/\//i.test(msg)) {
      return fallback;
    }
    return msg || fallback;
  }
  return fallback;
}
