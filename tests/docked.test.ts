import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSecurityGuard, type SecurityGuardConfig } from '../src';
import { browser } from './helpers';

/** The settings that the README describes, with the real detectors: F12 at 3 s, and a panel that takes 400 px of the window. */
function detectedAfterF12(config: SecurityGuardConfig, panel: boolean): { detected: boolean; clearedLater: boolean } {
  if (panel) vi.stubGlobal('innerWidth', 800);
  const listen = vi.spyOn(window, 'addEventListener');
  const guard = createSecurityGuard();
  const onDetected = vi.fn();
  const onCleared = vi.fn();
  guard.on('detected', onDetected);
  guard.on('cleared', onCleared);
  guard.start({ ...config, action: { type: 'callback', handler: () => undefined } });
  vi.advanceTimersByTime(3000);
  // Browsers do not let a script create a trusted event, so the listener gets a plain object.
  const onKey = listen.mock.calls.find(([type]) => type === 'keydown')![1] as (event: unknown) => void;
  onKey({ key: 'F12', isTrusted: true });
  vi.advanceTimersByTime(20000);
  const result = { detected: onDetected.mock.calls.length > 0, clearedLater: onCleared.mock.calls.length > 0 };
  guard.stop();
  return result;
}

describe('F12 with docked DevTools', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
    browser();
    vi.stubGlobal('outerWidth', 1200);
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('is not reported with the default settings', () => {
    expect(detectedAfterF12({}, true).detected).toBe(false);
  });
  it('is reported with a threshold of 35, until the shortcut expires', () => {
    expect(detectedAfterF12({ devtools: { threshold: 35 } }, true)).toEqual({ detected: true, clearedLater: true });
  });
  it('needs the panel', () => {
    expect(detectedAfterF12({ devtools: { threshold: 35 } }, false).detected).toBe(false);
  });
});
