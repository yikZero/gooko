// "3 min ago", kept true while it is on screen.
import { useSyncExternalStore } from "react";
import { ago } from "../time.ts";
import { getRelativeClockTick, subscribeRelativeClock } from "../visibility.ts";

/** Draws the caller again as time passes, while the window is looked at. */
export const useRelativeClock = (): void => void useSyncExternalStore(subscribeRelativeClock, getRelativeClockTick);

export function RelativeTime({ at }: { at: number }) {
  useRelativeClock();
  return <>{ago(at)}</>;
}
