"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Triggers once when the referenced element comes within `rootMargin` of the viewport.
 * Keeps below-the-fold WebGL scenes mounted after first entry so scroll stays smooth.
 */
export function useInViewOnce<T extends HTMLElement = HTMLDivElement>(
  rootMargin = "240px 0px"
) {
  const ref = useRef<T | null>(null);
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    if (hasEntered) return;
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      const raf = requestAnimationFrame(() => setHasEntered(true));
      return () => cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasEntered(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasEntered, rootMargin]);

  return { ref, hasEntered };
}
