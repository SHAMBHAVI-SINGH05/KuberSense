// Our API always answers errors as { error: { message, details? } }.
// These helpers turn an axios error into something a page can display.

export function getErrorMessage(err) {
  if (!err.response) return 'Cannot reach the server. Is it running?';
  return err.response.data?.error?.message || 'Something went wrong. Please try again.';
}

// 422 validation errors → { email: 'Invalid email address', password: '...' }
export function getFieldErrors(err) {
  const details = err.response?.data?.error?.details;
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.map((d) => [d.field, d.message]));
}
