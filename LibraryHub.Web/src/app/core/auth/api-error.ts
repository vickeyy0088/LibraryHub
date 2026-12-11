import { HttpErrorResponse } from '@angular/common/http';
import { ApiResponse } from '../models/auth.models';

export class ApiError extends Error {}

export function unwrap<T>(response: ApiResponse<T>): T {
  if (!response.success || response.data === null) {
    throw new ApiError(response.message || 'Request failed.');
  }
  return response.data;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Cannot reach the server. Is the API running?';
    const body = error.error as { message?: string; title?: string } | null;
    if (error.status === 429) return body?.message ?? 'Too many attempts. Please wait a moment and try again.';
    return body?.message ?? body?.title ?? 'Something went wrong. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}
