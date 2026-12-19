const MAX_TOOLTIP_LENGTH = 140;

const LEADING_VERB_REGEX =
  /^(enter|select|choose|search|filter|upload|toggle|pick|paste|type|add|edit|delete|remove|view|open|close|save|create|update|submit|reset|cancel|back|go|download|copy|share|refresh|manage|book|schedule|pay|confirm)\b/i;

export function truncateTooltip(text, maxLength = MAX_TOOLTIP_LENGTH) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

export function cleanLabelText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .replace(/[\s*:]+$/g, "")
    .trim();
}

export function humanizeIdentifier(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  return raw
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function stripLeadingOptionalNoise(text) {
  return cleanLabelText(text)
    .replace(/\s*\(optional\)\s*$/i, "")
    .trim();
}

export function formatInputAction(baseLabel, { tagName = "", inputType = "" } = {}) {
  const cleaned = stripLeadingOptionalNoise(baseLabel);
  const tag = String(tagName || "").toUpperCase();
  const type = String(inputType || "").toLowerCase();

  if (!cleaned) {
    if (tag === "SELECT") return "Select an option";
    if (type === "checkbox" || type === "radio") return "Toggle option";
    if (type === "file") return "Upload file";
    if (type === "date" || type === "datetime-local" || type === "month" || type === "time") {
      return "Pick a date";
    }
    if (type === "search") return "Search";
    return "Enter value";
  }

  if (LEADING_VERB_REGEX.test(cleaned)) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  const lower = cleaned
    .split(" ")
    .map((word) => {
      if (word.length >= 2 && word === word.toUpperCase() && /[A-Z]/.test(word)) {
        return word;
      }
      return word.toLowerCase();
    })
    .join(" ");

  if (tag === "SELECT") {
    return `Select ${lower}`;
  }
  if (type === "date" || type === "datetime-local" || type === "month" || type === "time") {
    return `Pick ${lower}`;
  }
  if (type === "checkbox" || type === "radio") {
    return `Toggle ${lower}`;
  }
  if (type === "file") {
    return `Upload ${lower}`;
  }
  if (type === "search") {
    return `Search ${lower}`;
  }
  return `Enter ${lower}`;
}

function getTextFromIds(idsString, doc) {
  if (!idsString || !doc?.getElementById) return "";
  const parts = String(idsString)
    .trim()
    .split(/\s+/)
    .map((id) => doc.getElementById(id)?.textContent || "")
    .map((txt) => cleanLabelText(txt))
    .filter(Boolean);
  return parts.join(" ");
}

function getDirectLabelText(labelEl, controlEl) {
  if (!labelEl) return "";
  // Prefer cloning when DOM methods exist so nested <select>/<option>/<input> text is excluded.
  if (typeof labelEl.cloneNode === "function" && typeof labelEl.querySelectorAll === "function") {
    const clone = labelEl.cloneNode(true);
    const descendants = clone.querySelectorAll("input, select, textarea, button, [role='tooltip']");
    for (const node of descendants) {
      node.remove?.();
    }
    return cleanLabelText(clone.textContent);
  }

  if (typeof labelEl.textContent === "string") {
    return cleanLabelText(labelEl.textContent);
  }

  if (controlEl?.id) {
    return "";
  }
  return "";
}

function findAssociatedLabelText(el, doc) {
  if (el?.labels && el.labels.length > 0) {
    const txt = getDirectLabelText(el.labels[0], el);
    if (txt) return txt;
  }

  const elId = el?.getAttribute?.("id") || el?.id;
  if (elId && doc?.querySelector) {
    try {
      const escapedId =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(elId)
          : String(elId).replace(/(["\\])/g, "\\$1");
      const labelEl = doc.querySelector(`label[for="${escapedId}"]`);
      const txt = getDirectLabelText(labelEl, el);
      if (txt) return txt;
    } catch {
      // ignore selector errors
    }
  }

  const wrappingLabel = el?.closest?.("label");
  if (wrappingLabel) {
    const txt = getDirectLabelText(wrappingLabel, el);
    if (txt) return txt;
  }

  return "";
}

function getSvgAccessibleText(el) {
  if (!el?.querySelector) return "";
  const titleNode = el.querySelector("svg title");
  if (titleNode?.textContent) return cleanLabelText(titleNode.textContent);
  const svgWithLabel = el.querySelector("svg[aria-label]");
  const ariaLabel = svgWithLabel?.getAttribute?.("aria-label");
  return ariaLabel ? cleanLabelText(ariaLabel) : "";
}

function appendStateSuffix(text, el) {
  if (!text) return "";
  const isDisabled = Boolean(
    el?.disabled ||
      el?.hasAttribute?.("disabled") ||
      el?.getAttribute?.("aria-disabled") === "true"
  );
  const isReadOnly = Boolean(el?.readOnly || el?.hasAttribute?.("readonly"));
  const isRequired = Boolean(
    el?.required ||
      el?.hasAttribute?.("required") ||
      el?.getAttribute?.("aria-required") === "true"
  );

  if (isDisabled) return `${text} (Disabled)`;
  if (isReadOnly) return `${text} (Read-only)`;
  if (isRequired) return `${text} (Required)`;
  return text;
}

/**
 * Resolves accessible, concise tooltip copy for any <input>, <select>,
 * <textarea>, <button>, [role="button"], or explicit [data-tooltip] element.
 */
export function resolveTooltipText(el, doc = typeof document !== "undefined" ? document : null) {
  if (!el || typeof el.getAttribute !== "function") return "";

  if (el.hasAttribute?.("data-no-tooltip") || el.closest?.("[data-no-tooltip]")) {
    return "";
  }

  const explicitTooltip =
    el.getAttribute("data-tooltip") ||
    el.getAttribute("data-original-title") ||
    el.getAttribute("title");
  if (explicitTooltip && String(explicitTooltip).trim()) {
    return truncateTooltip(String(explicitTooltip));
  }

  const tagName = String(el.tagName || "").toUpperCase();
  const role = String(el.getAttribute("role") || "").toLowerCase();
  const inputType = String(el.getAttribute("type") || el.type || "").toLowerCase();

  // Form controls
  if (tagName === "INPUT" || tagName === "SELECT" || tagName === "TEXTAREA") {
    if (tagName === "INPUT" && inputType === "hidden") return "";

    if (tagName === "INPUT" && (inputType === "submit" || inputType === "reset" || inputType === "button")) {
      const btnText =
        cleanLabelText(el.getAttribute("aria-label")) ||
        cleanLabelText(el.getAttribute("value") || el.value) ||
        (inputType === "submit" ? "Submit form" : inputType === "reset" ? "Reset form" : "Action button");
      return truncateTooltip(appendStateSuffix(btnText, el));
    }

    const label =
      cleanLabelText(el.getAttribute("aria-label")) ||
      getTextFromIds(el.getAttribute("aria-labelledby"), doc) ||
      findAssociatedLabelText(el, doc) ||
      cleanLabelText(el.getAttribute("placeholder") || el.placeholder) ||
      humanizeIdentifier(el.getAttribute("name") || el.name || el.getAttribute("id") || el.id);

    const formatted = formatInputAction(label, { tagName, inputType });
    return truncateTooltip(appendStateSuffix(formatted, el));
  }

  // Buttons and clickable [role="button"] controls
  if (tagName === "BUTTON" || role === "button") {
    const ariaLabel = cleanLabelText(el.getAttribute("aria-label"));
    const labelledByText = getTextFromIds(el.getAttribute("aria-labelledby"), doc);

    // Avoid showing oversized card paragraphs on non-native clickable card containers
    if (
      tagName !== "BUTTON" &&
      !ariaLabel &&
      !labelledByText &&
      typeof el.getBoundingClientRect === "function"
    ) {
      const rect = el.getBoundingClientRect();
      if (rect && rect.width > 360 && rect.height > 120) {
        return "";
      }
    }

    const visibleText = cleanLabelText(el.innerText || el.textContent);
    const svgText = getSvgAccessibleText(el);
    const fallbackTypeLabel =
      inputType === "submit"
        ? "Submit form"
        : inputType === "reset"
          ? "Reset form"
          : "";

    const baseText =
      ariaLabel ||
      labelledByText ||
      visibleText ||
      svgText ||
      fallbackTypeLabel ||
      humanizeIdentifier(el.getAttribute("name") || el.getAttribute("id"));

    if (!baseText) return "";

    const isDisabled = Boolean(
      el?.disabled ||
        el?.hasAttribute?.("disabled") ||
        el?.getAttribute?.("aria-disabled") === "true"
    );
    return truncateTooltip(isDisabled ? `${baseText} (Disabled)` : baseText);
  }

  return "";
}
