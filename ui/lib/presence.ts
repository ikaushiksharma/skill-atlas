import { useLayoutEffect, useState } from "react";

// Retain Radix surfaces through CSS exits; reopening cancels the pending unmount.
export function useSurfacePresence(open: boolean, exitDuration = 180) {
  const [present, setPresent] = useState(open);
  const [entered, setEntered] = useState(false);
  useLayoutEffect(() => {
    let first = 0,
      second = 0;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const keyboard = document.documentElement.hasAttribute("data-keyboard");
    if (open) {
      setPresent(true);
      if (keyboard) setEntered(true);
      else if (present) {
        first = requestAnimationFrame(() => {
          second = requestAnimationFrame(() => setEntered(true));
        });
      }
    } else {
      setEntered(false);
      const configuredExit =
        parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--motion-surface-exit",
          ),
        ) || exitDuration;
      const duration = keyboard
        ? 0
        : matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 150
          : configuredExit;
      if (!duration) setPresent(false);
      else timeout = setTimeout(() => setPresent(false), duration);
    }
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      clearTimeout(timeout);
    };
  }, [open, present, exitDuration]);
  return { present, motionState: open && entered ? "open" : "closed" };
}
