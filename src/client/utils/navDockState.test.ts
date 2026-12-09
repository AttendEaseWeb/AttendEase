import test from "node:test";
import assert from "node:assert/strict";
import {
  BOTTOM_SYSTEM_ZONE_PX,
  NAV_DOCK_LAST_COLLAPSE_STORAGE_KEY,
  NAV_DOCK_STORAGE_KEY,
  dampDragOffset,
  evaluateSwipeCollapse,
  isPointInBottomSystemZone,
  readLastCollapsedPosition,
  readNavDockState,
  writeLastCollapsedPosition,
  writeNavDockState,
} from "./navDockState";

function withMockStorage(
  impl: Partial<Storage>,
  fn: () => void,
): void {
  const prevWindow = (globalThis as any).window;
  (globalThis as any).window = {
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      length: 0,
      ...impl,
    },
  };
  try {
    fn();
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = prevWindow;
    }
  }
}

test("evaluateSwipeCollapse resolves left, right, and down distance thresholds", () => {
  assert.equal(
    evaluateSwipeCollapse({ dx: -44, dy: 4, durationMs: 220 }),
    "collapsed-left",
  );
  assert.equal(
    evaluateSwipeCollapse({ dx: 44, dy: -6, durationMs: 220 }),
    "collapsed-right",
  );
  assert.equal(
    evaluateSwipeCollapse({ dx: 5, dy: 44, durationMs: 220 }),
    "collapsed-center",
  );
  // Upward swipe must not collapse
  assert.equal(
    evaluateSwipeCollapse({ dx: 0, dy: -60, durationMs: 180 }),
    null,
  );
});

test("evaluateSwipeCollapse handles velocity flicks and snaps back slow short drags", () => {
  // Fast flick (< 40px, >= 18px, high velocity)
  assert.equal(
    evaluateSwipeCollapse({ dx: -24, dy: 2, durationMs: 30 }),
    "collapsed-left",
  );
  assert.equal(
    evaluateSwipeCollapse({ dx: 2, dy: 22, durationMs: 35 }),
    "collapsed-center",
  );
  // Slow short drag under 40px snaps back
  assert.equal(
    evaluateSwipeCollapse({ dx: -30, dy: 3, durationMs: 250 }),
    null,
  );
  // Tiny micro-jitter ignores even if fast
  assert.equal(
    evaluateSwipeCollapse({ dx: 10, dy: 0, durationMs: 8 }),
    null,
  );
});

test("evaluateSwipeCollapse rejects ambiguous diagonals and bottom OS gesture zone", () => {
  // Near 45-degree diagonal (ratio > tan(30deg)) is ambiguous -> snaps back
  assert.equal(
    evaluateSwipeCollapse({ dx: 48, dy: 42, durationMs: 150 }),
    null,
  );
  assert.equal(
    evaluateSwipeCollapse({ dx: -45, dy: 38, durationMs: 150 }),
    null,
  );
  // Clear horizontal swipe within ~20 degrees -> commits left
  assert.equal(
    evaluateSwipeCollapse({ dx: -55, dy: 18, durationMs: 180 }),
    "collapsed-left",
  );
  // Gesture starting within bottom 16px OS swipe zone -> ignored
  assert.equal(isPointInBottomSystemZone(832, 844), true);
  assert.equal(isPointInBottomSystemZone(844 - BOTTOM_SYSTEM_ZONE_PX - 1, 844), false);
  assert.equal(
    evaluateSwipeCollapse({
      dx: -60,
      dy: 0,
      durationMs: 120,
      startY: 836,
      viewportHeight: 844,
    }),
    null,
  );
});

test("dampDragOffset applies bounded feedback along drag direction", () => {
  const damped = dampDragOffset(-200, -100);
  assert.equal(damped.x, -44);
  assert.equal(damped.y, -8);

  const gentle = dampDragOffset(20, 20);
  assert.ok(gentle.x > 0 && gentle.x < 20);
  assert.ok(gentle.y > 0 && gentle.y < 20);
});

test("navDockState storage reads/writes valid states and handles storage exceptions safely", () => {
  const mem = new Map<string, string>();
  withMockStorage(
    {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v),
    },
    () => {
      assert.equal(readNavDockState(), "expanded");
      assert.equal(readLastCollapsedPosition(), "collapsed-center");

      writeNavDockState("collapsed-left");
      writeLastCollapsedPosition("collapsed-left");
      assert.equal(mem.get(NAV_DOCK_STORAGE_KEY), "collapsed-left");
      assert.equal(mem.get(NAV_DOCK_LAST_COLLAPSE_STORAGE_KEY), "collapsed-left");
      assert.equal(readNavDockState(), "collapsed-left");
      assert.equal(readLastCollapsedPosition(), "collapsed-left");

      // Invalid values fall back to safe defaults
      mem.set(NAV_DOCK_STORAGE_KEY, "invalid-value");
      mem.set(NAV_DOCK_LAST_COLLAPSE_STORAGE_KEY, "expanded");
      assert.equal(readNavDockState(), "expanded");
      assert.equal(readLastCollapsedPosition(), "collapsed-center");
    },
  );

  // Storage errors must never throw
  withMockStorage(
    {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    },
    () => {
      assert.doesNotThrow(() => writeNavDockState("collapsed-right"));
      assert.doesNotThrow(() => writeLastCollapsedPosition("collapsed-right"));
      assert.equal(readNavDockState(), "expanded");
      assert.equal(readLastCollapsedPosition(), "collapsed-center");
    },
  );
});
