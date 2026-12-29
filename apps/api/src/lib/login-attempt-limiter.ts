import { LOGIN_LIMIT } from './security.constants.js';

interface AttemptWindow {
  count: number;
  expiresAt: number;
}

function retryAfter(window: AttemptWindow, now: number): number {
  return Math.max(1, Math.ceil((window.expiresAt - now) / 1000));
}

export function createLoginAttemptLimiter(now: () => number = Date.now) {
  let globalWindow: AttemptWindow | undefined;
  const accounts = new Map<string, AttemptWindow>();
  let active = 0;

  return {
    reserveInFlight(): (() => void) | null {
      if (active >= LOGIN_LIMIT.concurrent.maxActive) return null;
      active += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        active -= 1;
      };
    },

    reserveGlobal(): number | null {
      const timestamp = now();
      if (!globalWindow || globalWindow.expiresAt <= timestamp) {
        globalWindow = { count: 0, expiresAt: timestamp + LOGIN_LIMIT.global.windowMs };
      }
      if (globalWindow.count >= LOGIN_LIMIT.global.attempts) {
        return retryAfter(globalWindow, timestamp);
      }
      globalWindow.count += 1;
      return null;
    },

    reserveAccount(email: string): number | null {
      const timestamp = now();
      for (const [key, window] of accounts) {
        if (window.expiresAt <= timestamp) accounts.delete(key);
      }

      const key = email.trim().toLowerCase();
      let window = accounts.get(key);
      if (!window) {
        window = { count: 0, expiresAt: timestamp + LOGIN_LIMIT.account.windowMs };
        accounts.set(key, window);
      }
      if (window.count >= LOGIN_LIMIT.account.attempts) {
        return retryAfter(window, timestamp);
      }
      window.count += 1;
      return null;
    },

    resetAccount(email: string): void {
      accounts.delete(email.trim().toLowerCase());
    },
  };
}
