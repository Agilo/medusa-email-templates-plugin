export const EMAIL_ERROR_CODES = {
  providerNotReady: 'email_provider_not_ready',
  transportFailed: 'email_transport_failed',
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object';

const parseJson = (value: string): unknown => {
  const trimmed = value.trim();

  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return undefined;
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    return undefined;
  }
};

const findValue = (
  error: unknown,
  key: 'code' | 'message',
  visited = new Set<unknown>(),
): unknown => {
  if (typeof error === 'string') {
    const parsed = parseJson(error);
    return parsed === undefined ? undefined : findValue(parsed, key, visited);
  }

  if (!isRecord(error) || visited.has(error)) {
    return undefined;
  }

  visited.add(error);

  // SDK and proxy versions wrap the same response differently.
  const wrapped = [
    error.response && isRecord(error.response)
      ? error.response.data
      : undefined,
    error.body,
    error.data,
  ];

  for (const value of wrapped) {
    const found = findValue(value, key, visited);

    if (found !== undefined) {
      return found;
    }
  }

  const direct = error[key];

  if (direct !== undefined) {
    if (key === 'message' && typeof direct !== 'string') {
      return findValue(direct, key, visited);
    }

    return direct;
  }

  for (const nestedKey of ['error', 'detail']) {
    const found = findValue(error[nestedKey], key, visited);

    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
};

const userFriendlyMessage = (
  message: string,
  code: string | undefined,
  fallback: string,
): string => {
  if (code === EMAIL_ERROR_CODES.providerNotReady) {
    return 'Your email service is not ready yet. Please check its settings.';
  }

  if (code === EMAIL_ERROR_CODES.transportFailed) {
    return 'We could not send the email. Please check your email service settings and try again.';
  }

  if (/column .* does not exist|relation .* does not exist/i.test(message)) {
    return 'Email settings need an update before this change can be saved. Please contact your administrator.';
  }

  if (/invalid liquid|liquid.*(parse|syntax)|unexpected token/i.test(message)) {
    return 'The email content has a formatting problem. Please review it and try again.';
  }

  if (/subject is required/i.test(message)) {
    return 'Please add a subject before saving this email.';
  }

  if (/requires a credential|credential.*(missing|required)/i.test(message)) {
    return 'Your email service is missing required information. Please check its settings.';
  }

  if (/failed to fetch|networkerror|network request failed/i.test(message)) {
    return 'We could not reach the server. Please check your connection and try again.';
  }

  if (/^\[object .+\]$/.test(message)) {
    return fallback;
  }

  if (/unauthorized|authentication required|session expired/i.test(message)) {
    return 'Your session may have expired. Please sign in again and retry.';
  }

  if (/forbidden|not allowed|permission denied/i.test(message)) {
    return 'You do not have permission to make this change.';
  }

  if (/not found|no longer available/i.test(message)) {
    return 'This item is no longer available. Please refresh the page and try again.';
  }

  // Do not show database, stack trace, file path, or serialized error details
  // in an admin toast. Those details belong in developer logs.
  if (
    message.length > 180 ||
    /sql|postgres|database|constraint|internal server error|stack trace|node_modules|\.tsx?:\d+|\bat\s+\w+\s*\(/i.test(
      message,
    )
  ) {
    return fallback;
  }

  return message;
};

const unwrapMessage = (message: string): string => {
  const parsed = parseJson(message);

  if (parsed === undefined) {
    return message;
  }

  const nested = findValue(parsed, 'message');

  return typeof nested === 'string' ? nested : message;
};

export const getApiErrorCode = (error: unknown): string | undefined => {
  const code = findValue(error, 'code');

  return typeof code === 'string' ? code : undefined;
};

export const getApiErrorMessage = (
  error: unknown,
  fallback = 'We could not complete that action. Please try again. If the problem continues, contact your administrator.',
): string => {
  const code = getApiErrorCode(error);
  const message = findValue(error, 'message');

  if (typeof message === 'string' && message.length) {
    return userFriendlyMessage(unwrapMessage(message), code, fallback);
  }

  if (error instanceof Error && error.message) {
    return userFriendlyMessage(unwrapMessage(error.message), code, fallback);
  }

  return fallback;
};
