import { useEffect, useRef, useState, type RefObject } from 'react';
import './type.css';

type Notice = { id: string; text: string };

const seen = new Set<string>();
let push: (n: Notice) => void = () => {};

/** Tensura-style system message. Each id shows at most once per visit. */
export function notify(id: string, text: string) {
  if (seen.has(id)) return;
  seen.add(id);
  push({ id, text });
}

/** Fires a notice the first time `ref` scrolls into view. */
export function useNoticeInView(ref: RefObject<HTMLElement | null>, id: string, text: string, threshold = 0.3) {
  useEffect(() => {
    const el = ref.current;
    if (!el || seen.has(id)) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          notify(id, text);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, id, text, threshold]);
}

const SHOW_MS = 4200;
const OUT_MS = 340;

export function NoticeToast() {
  const queue = useRef<Notice[]>([]);
  const [current, setCurrent] = useState<Notice | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    push = (n) => {
      queue.current.push(n);
      setCurrent((c) => c ?? queue.current.shift() ?? null);
    };
    return () => {
      push = () => {};
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    const t1 = window.setTimeout(() => setLeaving(true), SHOW_MS);
    const t2 = window.setTimeout(() => {
      setLeaving(false);
      setCurrent(queue.current.shift() ?? null);
    }, SHOW_MS + OUT_MS);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [current]);

  return (
    <div className="notice-host" role="status" aria-live="polite">
      {current && (
        <div className={`notice ${leaving ? 'is-out' : ''}`} key={current.id}>
          <span className="notice__bar" aria-hidden="true">
            SYSTEM.MSG
          </span>
          <p className="notice__body">
            <b className="notice__head">&gt; Notice.</b> {current.text}
          </p>
        </div>
      )}
    </div>
  );
}
