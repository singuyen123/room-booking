import { Injectable, Logger } from '@nestjs/common';
import { EmailMessage, IMailService } from '../interfaces/services/mail.service.interface';

/**
 * Log-only {@link IMailService}. It does not send real email — it records each
 * message via the Nest logger (and therefore the coordinated, correlation-id
 * tagged logs). Replace with an SMTP/provider transport when one is available;
 * callers depend only on {@link IMailService}.
 */
@Injectable()
export class LogMailService implements IMailService {
  private readonly logger = new Logger(LogMailService.name);

  async send(message: EmailMessage): Promise<void> {
    this.logger.log(`[email] to=<${message.to}> subject="${message.subject}"\n${message.body}`);
  }
}
