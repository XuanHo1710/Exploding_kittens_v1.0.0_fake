/**
 * Chuyển cảnh phủ màn hình vẽ bằng pixelfx: vào trận, vào trận Trùm, vào hầm, sang khu khác.
 * Thay cho SceneTransition. Giảm chuyển động hoặc chưa nạp ảnh thì trả về lớp mờ cũ (fallback).
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { reducedMotion } from './overworld-core';
import { loadPixelFx, pixelFxDuration } from './pixelfx-core';
import { drawTransition, transitionFx, TRANSITION_COVER_MS, type WorldTransition } from './pixelfx-world';

/** Thời lượng mong muốn (ms) của đoạn mở màn. Ngắn để khỏi bắt người chơi chờ. */
const WANT_MS: Record<WorldTransition, number> = { battle: 650, boss: 950, dungeon: 1200, zone: 850 };

/**
 * Mốc bắt đầu, tốc độ và độ dài thật. Mặc định chiếu từ lúc màn hình đã kín (cảnh mới nằm sẵn bên dưới);
 * `whole` chiếu cả đoạn che, dùng khi nơi gọi đổi cảnh ở TRANSITION_COVER_MS.
 */
export function pixelFxTransitionTiming(kind: WorldTransition, whole = false): { from: number; ms: number; rate: number } {
  const full = pixelFxDuration(transitionFx(kind)), from = whole ? 0 : TRANSITION_COVER_MS[kind];
  if (!full) return { from, ms: WANT_MS[kind], rate: 1 };
  const rate = whole ? 1.25 : Math.max(1, Math.min(1.6, (full - from) / WANT_MS[kind]));
  return { from, ms: (full - from) / rate, rate };
}

export function preloadPixelFxTransitions(): Promise<void> {
  return loadPixelFx((['battle', 'boss', 'dungeon', 'zone'] as const).map(transitionFx));
}

export function PixelFxTransition({ kind, label, fallback, whole, onDone }: { kind: WorldTransition; label?: string; fallback: ReactNode; whole?: boolean; onDone?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const [plain, setPlain] = useState(() => reducedMotion());
  useEffect(() => {
    let raf = 0, start = 0, alive = true;
    const { from, ms, rate } = pixelFxTransitionTiming(kind, whole);
    const timer = window.setTimeout(() => done.current?.(), ms + 40);
    if (!reducedMotion()) {
      const giveUp = window.setTimeout(() => { if (!start && alive) setPlain(true); }, 160);
      void loadPixelFx([transitionFx(kind)]).then(() => {
        window.clearTimeout(giveUp);
        const cv = canvas.current, ctx = cv?.getContext('2d');
        if (!alive || !cv || !ctx) return;
        const frame = (now: number) => {
          if (!alive) return;
          start ||= now;
          ctx.clearRect(0, 0, cv.width, cv.height);
          if (drawTransition(ctx, kind, from + (now - start) * rate, cv.width, cv.height)) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      });
    }
    return () => { alive = false; cancelAnimationFrame(raf); window.clearTimeout(timer); };
  }, [kind, whole]);
  if (plain) return <>{fallback}</>;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 37, pointerEvents: 'none', overflow: 'hidden', display: 'grid', placeItems: 'center' }} aria-hidden>
      <canvas ref={canvas} width={640} height={360} style={{ position: 'absolute', inset: 0, zIndex: -1, width: '100%', height: '100%', objectFit: 'cover', imageRendering: 'pixelated', display: 'block' }} />
      {label && <div className="exp-transition-label">{label}</div>}
    </div>
  );
}
