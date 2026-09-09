import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const RETRYABLE_RAW_METHODS = new Set(['$queryRaw', '$queryRawUnsafe', '$executeRaw', '$executeRawUnsafe']);

type RetryableFn = (...args: unknown[]) => Promise<unknown>;

function isTransientDbError(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  if (typeof code === 'string' && ['P1001', 'P1002', 'P1008', 'P1017'].includes(code)) {
    return true;
  }
  const message = err instanceof Error ? err.message : String(err);
  return /(E57P01|terminating connection|connection.{0,40}(closed|reset|refused)|server closed the connection|ECONN|EPIPE|database.{0,30}unreachable)/i.test(
    message
  );
}

function retryOnce<T>(task: () => Promise<T>): Promise<T> {
  return task().catch((err: unknown) => {
    if (!isTransientDbError(err)) throw err;
    const delay = 250 + Math.random() * 250;
    return new Promise<T>((resolve, reject) => {
      setTimeout(() => {
        task().then(resolve, (err2: unknown) => reject(isTransientDbError(err2) ? err : err2));
      }, delay);
    });
  });
}

function wrapRetry(fn: RetryableFn, thisArg: unknown): RetryableFn {
  return (...args: unknown[]) => retryOnce(() => fn.apply(thisArg, args));
}

function makePrismaClient(): PrismaClient {
  const client = new PrismaClient({
    log: [
      { emit: 'event', level: 'error' },
      { emit: 'event', level: 'warn' },
    ],
  });

  client.$on('error', (event) => {
    if (!isTransientDbError(event.message)) {
      console.error(`[prisma] error: ${event.message}`);
    }
  });
  client.$on('warn', (event) => {
    console.warn(`[prisma] warn: ${event.message}`);
  });

  return new Proxy(client, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof prop !== 'string') return value;

      if (RETRYABLE_RAW_METHODS.has(prop) && typeof value === 'function') {
        return wrapRetry(value as RetryableFn, target);
      }

      // Interactive transaction callbacks re-run safely when the connection was
      // dropped mid-tx (the server rolls back). Array-form transactions pass
      // through unwrapped so PrismaPromise laziness and symbol checks are kept.
      if (prop === '$transaction' && typeof value === 'function') {
        const transaction = value as (...args: unknown[]) => Promise<unknown>;
        return (...args: unknown[]) => {
          if (typeof args[0] === 'function') {
            return retryOnce(() => transaction.apply(target, args));
          }
          return transaction.apply(target, args);
        };
      }

      return value;
    },
  }) as PrismaClient;
}

export const prisma = globalForPrisma.prisma || makePrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;