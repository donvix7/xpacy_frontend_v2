"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";
import { resolveTooltipText } from "@/app/_lib/tooltip-text";

const TOOLTIP_SELECTOR =
  'button, [role="button"], input:not([type="hidden"]), select, textarea, [data-tooltip]';
const AUTO_ICON_SELECTOR =
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="reset"]):not([type="button"]):not([type="file"]):not([type="range"]):not([type="color"]), select, textarea';
const HOVER_DELAY_MS = 220;
const VIEWPORT_PADDING = 12;
const TARGET_GAP = 8;
const ICON_SIZE = 16;

function stashNativeTitle(target) {
  if (!target || typeof target.getAttribute !== "function") return;
  const nativeTitle = target.getAttribute("title");
  if (nativeTitle) {
    target.setAttribute("data-original-title", nativeTitle);
    target.removeAttribute("title");
  }
}

function getAssociatedLabel(el) {
  if (el?.labels && el.labels.length > 0) {
    return el.labels[0];
  }
  const elId = el?.getAttribute?.("id") || el?.id;
  if (elId) {
    try {
      const escaped =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(elId)
          : String(elId).replace(/(["\\])/g, "\\$1");
      const found = document.querySelector(`label[for="${escaped}"]`);
      if (found) return found;
    } catch {
      // ignore selector error
    }
  }
  return el?.closest?.("label") || null;
}

function hasExplicitInputIcon(el, labelEl) {
  if (labelEl?.parentElement?.querySelector('[data-input-tooltip-trigger="true"]')) {
    return true;
  }
  const formInputWrapper = el.closest?.(".flex.flex-col.space-y-2");
  if (formInputWrapper?.querySelector('[data-input-tooltip-trigger="true"]')) {
    const labelInWrapper = formInputWrapper.querySelector("label");
    if (!labelEl || labelInWrapper === labelEl) {
      return true;
    }
  }
  return false;
}

function isElementVisibleAndUnclipped(el, rect) {
  if (!rect || rect.width < 48 || rect.height < 24) return false;
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  if (
    rect.bottom <= 0 ||
    rect.top >= viewportH ||
    rect.right <= 0 ||
    rect.left >= viewportW
  ) {
    return false;
  }

  const style = window.getComputedStyle(el);
  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    parseFloat(style.opacity || "1") === 0
  ) {
    return false;
  }

  let ancestor = el.parentElement;
  while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
    const aStyle = window.getComputedStyle(ancestor);
    if (
      aStyle.display === "none" ||
      aStyle.visibility === "hidden" ||
      parseFloat(aStyle.opacity || "1") === 0
    ) {
      return false;
    }
    const overflowY = aStyle.overflowY;
    const overflowX = aStyle.overflowX;
    if (
      ["auto", "scroll", "hidden", "clip"].includes(overflowY) ||
      ["auto", "scroll", "hidden", "clip"].includes(overflowX)
    ) {
      const aRect = ancestor.getBoundingClientRect();
      if (
        rect.top < aRect.top - 4 ||
        rect.bottom > aRect.bottom + 4 ||
        rect.left < aRect.left - 4 ||
        rect.right > aRect.right + 4
      ) {
        return false;
      }
    }
    ancestor = ancestor.parentElement;
  }

  return true;
}

function computeLabelTextEndRect(labelEl) {
  if (!labelEl || typeof document.createRange !== "function") return null;
  const walker = document.createTreeWalker(labelEl, NodeFilter.SHOW_TEXT);
  let lastTextNode = null;
  let node = walker.nextNode();
  while (node) {
    if (node.textContent && node.textContent.trim()) {
      const parent = node.parentElement;
      if (!parent || !parent.closest("input, select, textarea, button")) {
        lastTextNode = node;
      }
    }
    node = walker.nextNode();
  }
  if (!lastTextNode) return null;
  const raw = lastTextNode.textContent || "";
  const trimmedEnd = raw.trimEnd().length;
  if (trimmedEnd <= 0) return null;
  const range = document.createRange();
  range.setStart(lastTextNode, Math.max(0, trimmedEnd - 1));
  range.setEnd(lastTextNode, trimmedEnd);
  const rects = range.getClientRects();
  if (rects && rects.length > 0) {
    return rects[rects.length - 1];
  }
  return null;
}

function computeAutoIcons() {
  if (typeof document === "undefined") return [];
  const elements = document.querySelectorAll(AUTO_ICON_SELECTOR);
  const icons = [];
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;

  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    if (el.hasAttribute("data-no-tooltip") || el.closest("[data-no-tooltip]")) {
      continue;
    }
    if (el.hasAttribute("data-tooltip-portal-ignore")) {
      continue;
    }

    const labelEl = getAssociatedLabel(el);
    if (hasExplicitInputIcon(el, labelEl)) {
      continue;
    }

    const rect = el.getBoundingClientRect();
    if (!isElementVisibleAndUnclipped(el, rect)) {
      continue;
    }

    const tooltip = resolveTooltipText(el, document);
    if (!tooltip) continue;

    let top = rect.top - 7;
    let left = rect.right - 14;
    let mode = "corner";

    if (labelEl) {
      const labelRect = labelEl.getBoundingClientRect();
      const labelVisible =
        labelRect.width > 0 &&
        labelRect.height > 0 &&
        labelRect.bottom > 0 &&
        labelRect.top < viewportH;
      const isSeparateLabel = !labelEl.contains(el);
      if (labelVisible && (isSeparateLabel || labelRect.height < rect.height + 36)) {
        const endRect = computeLabelTextEndRect(labelEl);
        if (endRect && endRect.width > 0 && endRect.right + 6 + ICON_SIZE < viewportW - 4) {
          top = endRect.top + endRect.height / 2 - ICON_SIZE / 2;
          left = endRect.right + 6;
          mode = "label";
        }
      }
    }

    if (top < 4 || top + ICON_SIZE > viewportH - 4 || left < 4 || left + ICON_SIZE > viewportW - 4) {
      continue;
    }

    const inDialog = Boolean(el.closest('[role="dialog"], [aria-modal="true"]'));
    icons.push({
      key: `${i}-${el.id || el.name || Math.round(rect.top)}-${Math.round(rect.left)}`,
      top,
      left,
      tooltip,
      mode,
      inDialog,
    });
  }

  return icons;
}

export default function GlobalTooltipProvider() {
  const [mounted, setMounted] = useState(false);
  const [tooltipState, setTooltipState] = useState(null);
  const [autoIcons, setAutoIcons] = useState([]);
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
  const rafRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const scheduleIconSync = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      setAutoIcons(computeAutoIcons());
    });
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
    const arrowLeft = Math.max(12, Math.min(rawArrowLeft, tipRect.width - 12));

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

    scheduleIconSync();

    const findMatchedTarget = (node) => {
      if (!(node instanceof Element)) return null;
      return node.closest(TOOLTIP_SELECTOR);
    };

    const handlePointerOver = (event) => {
      const target = findMatchedTarget(event.target);
      if (!target) return;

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
      const isTriggerIcon =
        target.getAttribute("data-input-tooltip-trigger") === "true" ||
        target.getAttribute("data-auto-tooltip-icon") === "true";
      if (isTriggerIcon) {
        showTooltipForTarget(target);
        return;
      }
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

    const handlePointerDown = (event) => {
      const target = findMatchedTarget(event.target);
      if (
        target &&
        (target.getAttribute("data-input-tooltip-trigger") === "true" ||
          target.getAttribute("data-auto-tooltip-icon") === "true")
      ) {
        clearHoverTimer();
        showTooltipForTarget(target);
        return;
      }
      hideTooltip();
    };

    const handleScroll = () => {
      if (activeTargetRef.current) {
        hideTooltip();
      }
      scheduleIconSync();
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
      scheduleIconSync();
    };

    const handleTransitionEnd = () => {
      scheduleIconSync();
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const targetEl = m.target instanceof Element ? m.target : null;
        if (
          targetEl?.closest?.("[data-auto-tooltip-layer]") ||
          targetEl?.closest?.('[role="tooltip"]')
        ) {
          continue;
        }
        scheduleIconSync();
        break;
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "open", "hidden", "aria-expanded"],
    });

    document.addEventListener("pointerover", handlePointerOver, true);
    document.addEventListener("pointerout", handlePointerOut, true);
    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("focusout", handleFocusOut, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("scroll", handleScroll, true);
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("transitionend", handleTransitionEnd, true);
    window.addEventListener("resize", handleResize);

    return () => {
      clearHoverTimer();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      observer.disconnect();
      document.removeEventListener("pointerover", handlePointerOver, true);
      document.removeEventListener("pointerout", handlePointerOut, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      document.removeEventListener("focusout", handleFocusOut, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("scroll", handleScroll, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("transitionend", handleTransitionEnd, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [
    mounted,
    clearHoverTimer,
    hideTooltip,
    scheduleIconSync,
    showTooltipForTarget,
    updateTooltipPosition,
  ]);

  if (!mounted) return null;

  return createPortal(
    <>
      {/* Automatic info icons for every visible input without a FormInput tooltip icon */}
      <div data-auto-tooltip-layer="true" className="pointer-events-none fixed inset-0 z-0">
        {autoIcons.map((icon) => (
          <button
            key={icon.key}
            type="button"
            data-auto-tooltip-icon="true"
            data-tooltip={icon.tooltip}
            aria-label={icon.tooltip}
            style={{
              top: `${icon.top}px`,
              left: `${icon.left}px`,
            }}
            className={`pointer-events-auto fixed flex h-4 w-4 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              icon.inDialog ? "z-[11500]" : "z-[40]"
            } ${
              icon.mode === "corner"
                ? "border border-line bg-card text-mute shadow-xs hover:border-primary/40 hover:text-primary"
                : "text-mute hover:text-primary"
            }`}
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ))}
      </div>

      {/* Floating tooltip popover for all buttons, inputs, and info icons */}
      {tooltipState?.text && (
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
        </div>
      )}
    </>,
    document.body
  );
}
