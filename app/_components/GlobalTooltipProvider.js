"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { resolveTooltipText } from "@/app/_lib/tooltip-text";

const TOOLTIP_SELECTOR =
  'button, [role="button"], input:not([type="hidden"]), select, textarea, [data-tooltip]';
const HOVER_DELAY_MS = 220;
const VIEWPORT_PADDING = 12;
const TARGET_GAP = 8;

function stashNativeTitle(target) {
  if (!target || typeof target.getAttribute !== "function") return;
  const nativeTitle = target.getAttribute("title");
  if (nativeTitle) {
    target.setAttribute("data-original-title", nativeTitle);
    target.removeAttribute("title");
  }
}

export default function GlobalTooltipProvider() {
  const [mounted, setMounted] = useState(false);
  const [tooltipState, setTooltipState] = useState(null);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    placement: "top",
    arrowLeft: 0,
    ready: false,
  });

  const activeTargetRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const tooltipElRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const hideTooltip = useCallback(() => {
    clearHoverTimer();
    activeTargetRef.current = null;
    setTooltipState(null);
  }, [clearHoverTimer]);

  const showTooltipForTarget = useCallback((target) => {
    if (!target || !document.contains(target)) return;
    stashNativeTitle(target);
    const text = resolveTooltipText(target, document);
    if (!text) {
      activeTargetRef.current = null;
      setTooltipState(null);
      return;
    }
    activeTargetRef.current = target;
    setPosition((prev) => ({ ...prev, ready: false }));
    setTooltipState({ text, target });
  }, []);

  const updateTooltipPosition = useCallback(() => {
    const target = tooltipState?.target;
    const tooltipEl = tooltipElRef.current;
    if (!target || !tooltipEl || !document.contains(target)) {
      return;
    }

    const rect = target.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hideTooltip();
      return;
    }

    const tipRect = tooltipEl.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    const targetCenterX = rect.left + rect.width / 2;
    let left = targetCenterX - tipRect.width / 2;
    left = Math.max(
      VIEWPORT_PADDING,
      Math.min(left, viewportW - tipRect.width - VIEWPORT_PADDING)
    );

    const spaceAbove = rect.top;
    const spaceBelow = viewportH - rect.bottom;
    let placement = "top";
    let top = rect.top - tipRect.height - TARGET_GAP;

    if (
      spaceAbove < tipRect.height + TARGET_GAP + VIEWPORT_PADDING &&
      spaceBelow > spaceAbove
    ) {
      placement = "bottom";
      top = rect.bottom + TARGET_GAP;
    }

    top = Math.max(
      VIEWPORT_PADDING,
      Math.min(top, viewportH - tipRect.height - VIEWPORT_PADDING)
    );

    const rawArrowLeft = targetCenterX - left;
    const arrowLeft = Math.max(
      12,
      Math.min(rawArrowLeft, tipRect.width - 12)
    );

    setPosition({
      top,
      left,
      placement,
      arrowLeft,
      ready: true,
    });
  }, [tooltipState, hideTooltip]);

  useLayoutEffect(() => {
    if (!tooltipState) return;
    updateTooltipPosition();
  }, [tooltipState, updateTooltipPosition]);

  useEffect(() => {
    if (!mounted) return;

    const findMatchedTarget = (node) => {
      if (!(node instanceof Element)) return null;
      return node.closest(TOOLTIP_SELECTOR);
    };

    const handlePointerOver = (event) => {
      const target = findMatchedTarget(event.target);
      if (!target) return;

      // Suppress native title immediately even before delay elapses
      stashNativeTitle(target);

      const relatedTarget =
        event.relatedTarget instanceof Element
          ? event.relatedTarget.closest(TOOLTIP_SELECTOR)
          : null;
      if (relatedTarget === target && activeTargetRef.current === target) {
        return;
      }

      clearHoverTimer();
      activeTargetRef.current = target;
      hoverTimerRef.current = window.setTimeout(() => {
        if (activeTargetRef.current === target) {
          showTooltipForTarget(target);
        }
      }, HOVER_DELAY_MS);
    };

    const handlePointerOut = (event) => {
      const target = findMatchedTarget(event.target);
      if (!target) return;
      const nextTarget =
        event.relatedTarget instanceof Element
          ? event.relatedTarget.closest(TOOLTIP_SELECTOR)
          : null;
      if (nextTarget === target) return;
      if (activeTargetRef.current === target) {
        hideTooltip();
      }
    };

    const handleFocusIn = (event) => {
      const target = findMatchedTarget(event.target);
      if (!target) return;
      clearHoverTimer();
      showTooltipForTarget(target);
    };

    const handleFocusOut = (event) => {
      const target = findMatchedTarget(event.target);
      if (!target) return;
      const nextFocused =
        event.relatedTarget instanceof Element
          ? event.relatedTarget.closest(TOOLTIP_SELECTOR)
          : null;
      if (nextFocused === target) return;
      if (activeTargetRef.current === target) {
        hideTooltip();
      }
    };

    const handlePointerDown = () => {
      hideTooltip();
    };

    const handleScroll = () => {
      if (activeTargetRef.current) {
        hideTooltip();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        hideTooltip();
      }
    };

    const handleResize = () => {
      if (activeTargetRef.current) {
        updateTooltipPosition();
      }
    };

    document.addEventListener("pointerover", handlePointerOver, true);
    document.addEventListener("pointerout", handlePointerOut, true);
    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("focusout", handleFocusOut, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("scroll", handleScroll, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleResize);

    return () => {
      clearHoverTimer();
      document.removeEventListener("pointerover", handlePointerOver, true);
      document.removeEventListener("pointerout", handlePointerOut, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      document.removeEventListener("focusout", handleFocusOut, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("scroll", handleScroll, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [mounted, clearHoverTimer, hideTooltip, showTooltipForTarget, updateTooltipPosition]);

  if (!mounted || !tooltipState?.text) return null;

  return createPortal(
    <div
      ref={tooltipElRef}
      role="tooltip"
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        opacity: position.ready ? 1 : 0,
      }}
      className="pointer-events-none fixed z-[99999] max-w-xs rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 font-sans text-xs font-medium leading-snug text-white shadow-lg transition-opacity duration-100 dark:border-slate-300 dark:bg-slate-100 dark:text-slate-950"
    >
      <span>{tooltipState.text}</span>
      <span
        aria-hidden="true"
        style={{ left: `${position.arrowLeft}px` }}
        className={`absolute h-2 w-2 -translate-x-1/2 rotate-45 border-slate-700/80 bg-slate-900 dark:border-slate-300 dark:bg-slate-100 ${
          position.placement === "top"
            ? "-bottom-1 border-b border-r"
            : "-top-1 border-l border-t"
        }`}
      />
    </div>,
    document.body
  );
}
