import { describe, expect, it, vi } from 'vitest';

import { logger } from '../../src/utils/logger';

describe('logger', () => {
  it('redacts sensitive meta fields before logging', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    logger.warn('Login failed', {
      email: 'a@example.com',
      password: 'secret',
      passwordHash: 'hash',
      accessToken: 'token'
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const line = spy.mock.calls[0]?.[0] as string;
    expect(line).toContain('Login failed'); // message is included as-is in line
    expect(line).toContain('[REDACTED]');
    expect(line).not.toContain('secret');
    spy.mockRestore();
  });

  it('does not attempt JSON meta formatting when meta is undefined', () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});

    logger.info('Hello world');

    expect(spy).toHaveBeenCalledTimes(1);
    const line = spy.mock.calls[0]?.[0] as string;
    expect(line).toContain('Hello world');
    // When meta is undefined, logger writes a line without JSON object suffix.
    expect(line).not.toContain('{');
    spy.mockRestore();
  });

  it('logger.debug logs when NODE_ENV is not production (and redacts meta)', () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    logger.debug('Debugging', { password: 'secret' });

    expect(spy).toHaveBeenCalledTimes(1);
    const line = spy.mock.calls[0]?.[0] as string;
    expect(line).toContain('Debugging');
    expect(line).toContain('[REDACTED]');

    spy.mockRestore();
    process.env.NODE_ENV = prev;
  });

  it('logger.debug is silent when NODE_ENV is production', () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    logger.debug('Should not log');

    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    process.env.NODE_ENV = prev;
  });
});

