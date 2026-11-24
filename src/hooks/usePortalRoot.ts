import { useEffect, useRef } from "react";

/**
 * Returns a stable <div> that is appended to document.body once and
 * removed when the calling component unmounts.
 *
 * Using a dedicated container (instead of document.body directly) prevents
 * the React "removeChild: node is not a child of this node" crash that
 * occurs when a portal target is shared and React tries to reconcile against
 * the wrong parent during rapid unmount / remount cycles (e.g. auth-state
 * transitions).
 */
export function usePortalRoot(): HTMLDivElement | null {
  const containerRef = useRef<HTMLDivElement | null>(null);

  if (typeof document === "undefined") return null;

  if (!containerRef.current) {
    containerRef.current = document.createElement("div");
  }

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    document.body.appendChild(el);
    return () => {
      // Only remove if still attached (guard against double-unmount in
      // React Strict Mode dev double-invocation).
      if (el.parentNode === document.body) {
        document.body.removeChild(el);
      }
    };
  }, []);

  return containerRef.current;
}

