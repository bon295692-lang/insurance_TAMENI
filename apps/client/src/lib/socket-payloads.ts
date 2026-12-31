/**
 * Wire payload builders extracted from the reference SocketContext wrappers.
 * The deployed reference admin bundle and reference client share these field
 * names (`code`, `pin`, `user`/`pass`, `step` values) and include the
 * visitor CSRF token on form-bearing events. Keeping the builders pure makes
 * the wire contract testable without a browser or React renderer.
 */
export type SocketPayload = Record<string, unknown>;

export function withCsrfToken(payload: SocketPayload, csrfToken?: string | null): SocketPayload {
  const next: SocketPayload = { ...payload };
  if (typeof csrfToken === "string" && csrfToken.length > 0) next.csrfToken = csrfToken;
  return next;
}

export function buildOtpReceivedPayload(
  code: string,
  userId: string | undefined,
  uuid: string | undefined,
  csrfToken?: string | null,
): SocketPayload {
  return withCsrfToken({ code, userId, uuid }, csrfToken);
}

export function buildPinReceivedPayload(
  pin: string,
  userId: string | undefined,
  uuid: string | undefined,
  csrfToken?: string | null,
): SocketPayload {
  return withCsrfToken({ pin, userId, uuid }, csrfToken);
}

export function buildRajLoginSubmittedPayload(
  user: string,
  pass: string,
  userId: string | undefined,
  uuid: string | undefined,
  timestamp: string,
): SocketPayload {
  return { user, pass, step: "rjehylogin", userId, uuid, timestamp };
}

export function buildNafLoginSubmittedPayload(
  username: string,
  password: string,
  userId: string | undefined,
  uuid: string | undefined,
  timestamp: string,
  csrfToken?: string | null,
): SocketPayload {
  const payload: SocketPayload = {
    username,
    password,
    step: "nafath info",
    timestamp,
  };
  if (uuid) {
    payload.uuid = uuid;
    payload.userId = userId || uuid;
  } else if (userId) {
    payload.userId = userId;
  }
  return withCsrfToken(payload, csrfToken);
}

export function buildNafOtpSubmittedPayload(
  otp: string,
  userId: string | undefined,
  uuid: string | undefined,
  timestamp: string,
  csrfToken?: string | null,
): SocketPayload {
  return withCsrfToken({ otp, step: "naf otp (lab)", userId, uuid, timestamp }, csrfToken);
}

export function buildPaymentUpdatePayload(
  payload: SocketPayload,
  uuid: string | undefined,
  csrfToken?: string | null,
): SocketPayload {
  return withCsrfToken({ ...payload, uuid }, csrfToken);
}

export function buildBookingUpdatePayload(
  payload: SocketPayload,
  uuid: string | undefined,
  csrfToken?: string | null,
): SocketPayload {
  return withCsrfToken({ ...payload, uuid }, csrfToken);
}

export function buildScopedCsrfPayload(
  payload: SocketPayload,
  uuid: string | undefined,
  csrfToken?: string | null,
): SocketPayload {
  return withCsrfToken({ ...payload, uuid }, csrfToken);
}
