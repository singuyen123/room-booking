/** Injection token for the mail service implementation. */
export const MAIL_SERVICE = 'MAIL_SERVICE';

/** A single outbound email message. */
export interface EmailMessage {
  to: string;
  subject: string;
  body: string;
}

/**
 * Transport-agnostic mail contract. The current implementation only logs the
 * message; swap in an SMTP/provider-backed implementation behind this token
 * without touching callers.
 */
export interface IMailService {
  /** Deliver a single message. Implementations must not throw on transport
   * failure unless the caller is prepared to handle it. */
  send(message: EmailMessage): Promise<void>;
}
