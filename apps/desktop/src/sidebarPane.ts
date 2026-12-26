// How wide the sidebar is, and whether it is folded away. Its edge is dragged, moved with the arrow keys, or pressed
// twice for the usual width; dragged in far enough it folds, and back out in the same drag it opens.
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

const FOLDED_KEY = "gooko.sidebar";
const WIDTH_KEY = "gooko.sidebarWidth";

export const SIDEBAR_MIN = 220;
export const SIDEBAR_MAX = 380;
const SIDEBAR_DEFAULT = 268;
/** Half the narrowest width: where a drag folds or opens it. */
const FOLD_AT = SIDEBAR_MIN / 2;
/** The columns glide when it folds or opens under the pointer (`motion.panel`). */
const GLIDE_MS = 220;

const clamp = (width: number) => Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, Math.round(width)));

/** What a drag of the edge makes of the sidebar: `from` is its width as the drag began. */
export function dragSidebar(from: number, moved: number): { folded: boolean; width: number } {
  const at = from + moved;
  return { folded: at < FOLD_AT, width: clamp(at) };
}

function savedWidth(): number {
  const saved = Number(localStorage.getItem(WIDTH_KEY));
  return Number.isFinite(saved) && saved >= SIDEBAR_MIN && saved <= SIDEBAR_MAX ? saved : SIDEBAR_DEFAULT;
}

export function useSidebarPane() {
  const [pane, setPane] = useState(() => ({ folded: localStorage.getItem(FOLDED_KEY) === "collapsed", width: savedWidth() }));
  const [resizing, setResizing] = useState(false);
  const [gliding, setGliding] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef(pane);
  const endDragRef = useRef<(() => void) | null>(null);
  useEffect(() => () => endDragRef.current?.(), []);

  const save = useCallback((next: { folded: boolean; width: number }) => {
    paneRef.current = next;
    setPane(next);
    localStorage.setItem(FOLDED_KEY, next.folded ? "collapsed" : "open");
    localStorage.setItem(WIDTH_KEY, String(next.width));
  }, []);

  const onResizeStart = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      endDragRef.current?.();
      const startX = e.clientX;
      const before = paneRef.current;
      let latest = before;
      let glide: ReturnType<typeof setTimeout> | undefined;
      setResizing(true);
      const onMove = (ev: PointerEvent) => {
        const next = dragSidebar(before.width, ev.clientX - startX);
        if (next.folded !== latest.folded) {
          setPane(next);
          setGliding(true);
          clearTimeout(glide);
          glide = setTimeout(() => setGliding(false), GLIDE_MS);
        }
        latest = next;
        shellRef.current?.style.setProperty("--side-w", `${next.width}px`);
      };
      const finish = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        window.removeEventListener("blur", finish);
        endDragRef.current = null;
        clearTimeout(glide);
        setGliding(false);
        setResizing(false);
        // Folded, it opens again as wide as it was before the drag, not at its narrowest.
        const width = latest.folded ? before.width : latest.width;
        shellRef.current?.style.setProperty("--side-w", `${width}px`);
        save({ folded: latest.folded, width });
      };
      endDragRef.current = finish;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
      window.addEventListener("blur", finish);
    },
    [save],
  );

  const actions = useMemo(
    () => ({
      fold: () => save({ ...paneRef.current, folded: true }),
      open: () => save({ ...paneRef.current, folded: false }),
      toggle: () => save({ ...paneRef.current, folded: !paneRef.current.folded }),
      reset: () => save({ folded: false, width: SIDEBAR_DEFAULT }),
      step: (delta: number) => save({ folded: false, width: clamp(paneRef.current.width + delta) }),
    }),
    [save],
  );

  return { ...pane, ...actions, resizing, gliding, shellRef, onResizeStart };
}
