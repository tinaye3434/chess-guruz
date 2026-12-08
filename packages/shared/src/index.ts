/**
 * Contracts shared by the API and the web app.
 *
 * T-001-12 fills this package with `Money`, `PERMISSIONS`, `ERROR_CODES` and the
 * zod DTO schemas. The error envelope is here first because both sides need to
 * agree on its shape before either of them has an endpoint: a club treasurer
 * reading "code: ORG_FIELD_FROZEN" and a form highlighting the right field are
 * the same contract seen from two sides (plan.md §4).
 */

/** The product name, used in the health payload and log lines. */
export const APP_NAME = 'chess-guruz';

/**
 * One field-level complaint. `field` is a dot path (`person.primaryEmail`) so the
 * frontend can attach the message to the input that caused it.
 */
export interface ErrorDetail {
  readonly field: string;
  readonly message: string;
}

/**
 * Every failing response carries this shape; `code` is a stable machine value that
 * never changes with wording, because the frontend branches on it and the wording
 * is allowed to improve.
 */
export interface ErrorEnvelope {
  readonly code: string;
  readonly message: string;
  readonly details: readonly ErrorDetail[];
}
