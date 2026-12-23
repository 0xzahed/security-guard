import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDevToolGuard, type DevToolGuardState } from '../src/react';
import { DebuggerDetector, DimensionDetector } from '../src/detectors';
import type { SecurityGuardConfig } from '../src/types';
import { browser, observation } from './helpers';

(globalThis as Record<string, unknown>)['IS_REACT_ACT_ENVIRONMENT'] = true;

const fast: SecurityGuardConfig = { debugger: true, debounce: 0, clearDebounce: 0, cooldown: 0 };
let root: Root;
let last: DevToolGuardState;

function Probe({ config, deps }: { config: SecurityGuardConfig; deps?: unknown[] }) {
  last = useDevToolGuard(config, deps);
  return null;
}
const render = (config: SecurityGuardConfig, deps?: unknown[]) => act(async () => root.render(createElement(StrictMode, null, createElement(Probe, deps ? { config, deps } : { config }))));
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
let open = false;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
  browser();
  open = false;
  vi.spyOn(DimensionDetector.prototype, 'sample').mockImplementation(() => observation('dimension', open));
  vi.spyOn(DebuggerDetector.prototype, 'sample').mockImplementation(() => observation('debugger', open));
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useDevToolGuard', () => {
  it('reports a detection, calls the latest onDetected and shows nothing by default', async () => {
    const first = vi.fn();
    const latest = vi.fn();
    await render({ ...fast, onDetected: first });
    expect(last).toEqual({ detected: false, confidence: 0 });
    await render({ ...fast, onDetected: latest });
    open = true;
    await advance(3000);
    expect(last).toEqual({ detected: true, confidence: 60 });
    expect(latest).toHaveBeenCalled();
    expect(first).not.toHaveBeenCalled();
    expect(document.querySelector('[data-security-guard]')).toBeNull();
    open = false;
    await advance(3000);
    expect(last).toEqual({ detected: false, confidence: 0 });
  });

  it('stops all timers on unmount', async () => {
    await render(fast);
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    await act(async () => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
    root = createRoot(document.createElement('div'));
  });

  it('restarts with new options only when deps change', async () => {
    await render({ ...fast, devtools: true }, [1]);
    open = true;
    await render({ ...fast, devtools: false }, [1]);
    await advance(3000);
    expect(last.detected).toBe(true);
    await render({ ...fast, devtools: false }, [2]);
    expect(last).toEqual({ detected: false, confidence: 0 });
    expect(vi.getTimerCount()).toBe(0);
  });
});
