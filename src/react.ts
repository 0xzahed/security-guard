'use client';
import { useEffect, useRef, useState } from 'react';
import type { DependencyList } from 'react';
import { SecurityGuardInstance } from './guard';
import type { EventHandler, SecurityGuardConfig } from './types';

export interface DevToolGuardState {
  /** True from a confirmed detection until the evidence clears. A heuristic, not proof. */
  detected: boolean;
  /** Score from 0 to 100 of the last detection, 0 when nothing is detected. */
  confidence: number;
}

const CLEAR: DevToolGuardState = { detected: false, confidence: 0 };

/**
 * Runs an isolated guard while the component is mounted and stops it on unmount.
 * Without an action it only reports state, so nothing is shown or blocked.
 * `onDetected` is always the latest one. Other options are read on mount and again when `deps` change.
 */
export function useDevToolGuard(config: SecurityGuardConfig = {}, deps: DependencyList = []): DevToolGuardState {
  const [state, setState] = useState<DevToolGuardState>(CLEAR);
  const onDetected = useRef<EventHandler | undefined>(undefined);
  useEffect(() => { onDetected.current = config.onDetected; });

  useEffect(() => {
    const guard = new SecurityGuardInstance();
    guard.on('detected', event => setState({ detected: true, confidence: event.confidence }));
    guard.on('cleared', () => setState(CLEAR));
    guard.start({
      ...config,
      action: config.action ?? { type: 'callback', handler: () => undefined },
      onDetected: event => onDetected.current?.(event),
    });
    return () => {
      guard.stop();
      setState(CLEAR);
    };
  }, deps);

  return state;
}
