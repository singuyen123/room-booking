import { Logger } from '@nestjs/common';

const logger = new Logger('Performance');

/**
 * Method decorator that measures and logs a method's execution time.
 *
 * Works for both synchronous and `Promise`-returning methods, and logs whether
 * the call succeeded or threw. The log line is emitted through the application
 * logger, so it automatically carries the request's correlation id — letting you
 * see, per request, how long each function took.
 *
 * @param level Winston level to log at (default `debug`).
 *
 * @example
 *   \@LogExecutionTime()
 *   async create(dto: CreateBookingDto) { ... }
 */
export function LogExecutionTime(level: 'debug' | 'verbose' | 'log' = 'debug'): MethodDecorator {
  return (target, propertyKey, descriptor: PropertyDescriptor): PropertyDescriptor => {
    const original = descriptor.value;
    const label = `${target.constructor.name}.${String(propertyKey)}`;

    descriptor.value = function (...args: unknown[]): unknown {
      const start = process.hrtime.bigint();
      const elapsedMs = (): string =>
        (Number(process.hrtime.bigint() - start) / 1_000_000).toFixed(2);
      const emit = (outcome: string): void =>
        logger[level](`${label} ${outcome} in ${elapsedMs()}ms`);

      try {
        const result = original.apply(this, args);
        if (result instanceof Promise) {
          return result.then(
            (value) => {
              emit('completed');
              return value;
            },
            (err) => {
              emit('failed');
              throw err;
            },
          );
        }
        emit('completed');
        return result;
      } catch (err) {
        emit('failed');
        throw err;
      }
    };

    return descriptor;
  };
}
