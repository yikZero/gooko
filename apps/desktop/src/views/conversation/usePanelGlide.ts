// The panel beside the chat glides in and out when the person opens or closes it; what opens or goes by itself (a task's
// details on arriving at it) is there at once. The panel keeps its width and only its margin moves, so nothing in it
// wraps again on the way, and the chat takes the room that is left. A very long chat takes its new width in one step, and the panel glides over it.
import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from "react";
import { EASE_OUT, reducedMotion } from "@/components/imageLightboxMotion";

/** `motion.panel`, as the sidebar's. */
const GLIDE_MS = 220;
/** With more elements than this in the chat, wrapping its text again takes longer than a frame. */
const HEAVY_CHAT = 3000;

/** `panel` is what is open; `drawn` is what to draw, which stays until it has glided out. */
export function usePanelGlide<P extends string>(
  panel: P | undefined,
  page: RefObject<HTMLElement | null>,
  pane: RefObject<HTMLDivElement | null>,
  /** The panel's part of the page as it opens, in percent. */
  share: number,
) {
  const [last, setLast] = useState(panel);
  if (panel && panel !== last) setLast(panel);
  // The page's width as the person asked. Read then, when nothing has changed yet: reading it once the panel is in would
  // lay the whole chat out one more time.
  const asked = useRef<number>(undefined);
  const running = useRef<Animation>(undefined);
  const shareRef = useRef(share);
  shareRef.current = share;
  const wasOpen = useRef(panel !== undefined);

  useLayoutEffect(() => {
    const open = panel !== undefined;
    const room = open !== wasOpen.current ? asked.current : undefined;
    asked.current = undefined;
    wasOpen.current = open;
    const el = pane.current;
    const group = el?.parentElement;
    if (!el || !group || !room || reducedMotion()) {
      if (!open) setLast(undefined);
      return;
    }
    const under = running.current && ["running", "paused"].includes(running.current.playState);
    const before = under ? group.getBoundingClientRect().right - el.getBoundingClientRect().right : undefined;
    const width = before !== undefined || !open ? el.offsetWidth : (room * shareRef.current) / 100;
    running.current?.cancel();
    const from = before ?? (open ? -width : 0);
    const to = open ? 0 : -width;
    const heavy = group.getElementsByTagName("*").length > HEAVY_CHAT;
    const at = (x: number) => ({
      flex: `0 0 ${width}px`,
      marginRight: `${heavy ? to : x}px`,
      transform: heavy ? `translateX(${to - x}px)` : "none",
    });
    const animation = el.animate([at(from), at(to)], {
      duration: GLIDE_MS,
      easing: EASE_OUT,
      fill: open ? "none" : "forwards",
    });
    running.current = animation;
    if (heavy) {
      // Wrapping the chat again takes the first frames: the glide starts after them, or its first half would be lost.
      animation.pause();
      requestAnimationFrame(() => requestAnimationFrame(() => animation.playState === "paused" && animation.play()));
    }
    if (!open) animation.onfinish = () => setLast(undefined);
  }, [panel, pane]);

  /** Call as the person opens or closes the panel. */
  const byHand = useCallback(() => {
    asked.current = page.current?.clientWidth;
  }, [page]);
  return { drawn: panel ?? last, byHand };
}
