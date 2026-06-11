import { utilities as nestWinstonUtilities } from 'nest-winston';
import * as winston from 'winston';
import 'winston-daily-rotate-file';
import { getCorrelationId } from '../utils/request-context';

/**
 * Winston format that stamps every entry with the current request's correlation
 * id (from the async request context). This is what makes logging "coordinated":
 * all lines produced while handling one request carry the same id. The id is
 * added as a structured field (for the JSON files) and prefixed onto the message
 * (so it is visible on the human-readable console).
 */
const correlationFormat = winston.format((info) => {
  const correlationId = getCorrelationId();
  if (correlationId) {
    info.correlationId = correlationId;
    info.message = `[${correlationId}] ${info.message}`;
  }
  return info;
});

/**
 * Builds the Winston options used as the application-wide logger.
 *
 * Transports:
 *  - Console: colourised, human-readable (local dev).
 *  - `application-%DATE%.log`: all logs at the configured level (14-day retention).
 *  - `error-%DATE%.log`: error-level only (30-day retention) for fast triage.
 */
export const buildWinstonOptions = (level: string, logDir: string): winston.LoggerOptions => ({
  level,
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        correlationFormat(),
        winston.format.timestamp(),
        winston.format.ms(),
        nestWinstonUtilities.format.nestLike('RoomBooking', {
          colors: true,
          prettyPrint: true,
        }),
      ),
    }),
    new winston.transports.DailyRotateFile({
      dirname: logDir,
      filename: 'application-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxFiles: '14d',
      format: winston.format.combine(
        correlationFormat(),
        winston.format.timestamp(),
        winston.format.json(),
      ),
    }),
    new winston.transports.DailyRotateFile({
      level: 'error',
      dirname: logDir,
      filename: 'error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxFiles: '30d',
      format: winston.format.combine(
        correlationFormat(),
        winston.format.timestamp(),
        winston.format.json(),
      ),
    }),
  ],
});
