// Hybrid logical clock. Compare (wallMs, counter, deviceId) lexicographically.
export interface HLC {
  wallMs: number;
  counter: number;
  deviceId: string;
}

export function hlcCompare(a: HLC, b: HLC): number {
  if (a.wallMs !== b.wallMs) return a.wallMs - b.wallMs;
  if (a.counter !== b.counter) return a.counter - b.counter;
  if (a.deviceId === b.deviceId) return 0;
  return a.deviceId < b.deviceId ? -1 : 1;
}

export function advanceHlc(local: HLC, remote?: HLC): HLC {
  const wallMs = Math.max(Date.now(), local.wallMs, remote?.wallMs ?? 0);
  if (wallMs === local.wallMs && wallMs === (remote?.wallMs ?? -1)) {
    return { wallMs, counter: Math.max(local.counter, remote?.counter ?? 0) + 1, deviceId: local.deviceId };
  }
  if (wallMs === local.wallMs) return { wallMs, counter: local.counter + 1, deviceId: local.deviceId };
  if (wallMs === remote?.wallMs) return { wallMs, counter: (remote?.counter ?? 0) + 1, deviceId: local.deviceId };
  return { wallMs, counter: 0, deviceId: local.deviceId };
}
