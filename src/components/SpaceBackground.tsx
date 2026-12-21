import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { type ViewportProps } from '../flight/FlightViewport';

const Viewport = lazy(() => import('../flight/FlightViewport'));

class GraphicsBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export type SceneStatus = 'loading' | 'ready' | 'static';

export function SpaceBackground({ reduced, status, setStatus, ...props }: Omit<ViewportProps, 'onReady' | 'onFailure' | 'onProgress'> & {
  reduced: boolean;
  status: SceneStatus;
  setStatus: (status: SceneStatus) => void;
}) {
  const [supported, setSupported] = useState(false);
  const [progress, setProgress] = useState(0);
  const ready = useCallback(() => setStatus('ready'), [setStatus]);
  const failure = useCallback(() => setStatus('static'), [setStatus]);

  useEffect(() => {
    if (reduced) return;
    let context: WebGL2RenderingContext | null = null;
    try {
      context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    } catch {
      failure();
      return;
    }
    if (!context) {
      failure();
      return;
    }
    setSupported(true);
    context.getExtension('WEBGL_lose_context')?.loseContext();
  }, [reduced, failure]);

  return (
    <>
      <div className="space-background" aria-hidden="true">
        {!reduced && supported && status !== 'static' && (
          <GraphicsBoundary onFailure={failure}>
            <Suspense fallback={null}>
              <Viewport {...props} onReady={ready} onFailure={failure} onProgress={setProgress} />
            </Suspense>
          </GraphicsBoundary>
        )}
      </div>
      {!reduced && !props.compact && status === 'loading' && (
        <div className="flight-loading" role="status">
          <span className="flight-loading-star" aria-hidden="true" />
          <span>Loading 3D environment</span>
          <progress value={Math.max(7, progress)} max={100} aria-label="3D environment loading progress" />
        </div>
      )}
    </>
  );
}

export function StarCursor({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const cursor = ref.current;
    if (!enabled || !cursor) return;
    const move = (event: PointerEvent) => {
      cursor.style.translate = (event.clientX + 14) + 'px ' + (event.clientY + 13) + 'px';
      cursor.style.opacity = '1';
    };
    const hide = () => { cursor.style.opacity = '0'; };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', hide);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', hide);
    };
  }, [enabled]);
  return enabled ? <span className="star-cursor" ref={ref} aria-hidden="true">✦</span> : null;
}
