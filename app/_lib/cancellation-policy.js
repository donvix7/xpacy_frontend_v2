const POLICY_PRESETS = {
  NON_REFUNDABLE: {
    title: "No refund",
    description: "This reservation is non-refundable.",
  },
  NO_REFUND: {
    title: "No refund",
    description: "This reservation is non-refundable.",
  },
  STRICT: {
    title: "Strict",
    description: "Cancel within 48 hours of booking and at least 14 days before check-in for a full refund.",
  },
  MODERATE: {
    title: "Moderate",
    description: "Free cancellation up to 5 days before check-in.",
  },
  FLEXIBLE: {
    title: "Flexible",
    description: "Full refund up to 24 hours before check-in.",
  },
  FREE_CANCELLATION: {
    title: "Free cancellation",
    description: "Cancel before the cutoff time for a full refund.",
  },
};

function findRawCandidate(source) {
  if (!source || typeof source !== "object") return null;

  const directKeys = [
    "cancellationPolicy",
    "cancellation_policy",
    "cancelPolicy",
    "cancel_policy",
    "cancellationTerms",
    "cancellation_terms",
  ];

  for (const key of directKeys) {
    const val = source[key];
    if (val !== undefined && val !== null && val !== "") {
      return val;
    }
  }

  const nestedContainers = [
    source.policies,
    source.terms,
    source.rules,
    source.availability,
    source.metadata,
  ];

  for (const container of nestedContainers) {
    if (!container || typeof container !== "object" || Array.isArray(container)) {
      continue;
    }
    for (const key of [...directKeys, "cancellation"]) {
      const val = container[key];
      if (val !== undefined && val !== null && val !== "") {
        return val;
      }
    }
  }

  return null;
}

/**
 * Normalizes a raw cancellation policy value (string, object, or already-normalized
 * policy object) into `{ available: true, title, description, cutoffDate, cutoffHours, refundEligibility }`,
 * or `null` when unavailable.
 */
export function normalizeCancellationPolicy(raw) {
  if (raw === undefined || raw === null) return null;

  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    const normalizedKey = trimmed.toUpperCase().replace(/[\s-]+/g, "_");
    const preset = POLICY_PRESETS[normalizedKey];
    if (preset) {
      return {
        available: true,
        title: preset.title,
        description: preset.description,
        cutoffDate: null,
        cutoffHours: null,
        refundEligibility: null,
      };
    }

    return {
      available: true,
      title: "Cancellation policy",
      description: trimmed,
      cutoffDate: null,
      cutoffHours: null,
      refundEligibility: null,
    };
  }

  if (typeof raw === "object" && !Array.isArray(raw)) {
    if (raw.available === false) return null;

    const rawTitle =
      raw.title ??
      raw.name ??
      raw.label ??
      raw.type ??
      raw.policyType ??
      null;
    const rawDescription =
      raw.description ??
      raw.summary ??
      raw.details ??
      raw.text ??
      raw.message ??
      raw.terms ??
      null;
    const cutoffDate =
      raw.cutoffDate ??
      raw.cutoff_date ??
      raw.after ??
      raw.deadline ??
      null;
    const rawCutoffHours =
      raw.cutoffHours ?? raw.cutoff_hours ?? raw.noticeHours ?? null;
    const cutoffHours =
      rawCutoffHours !== null &&
      rawCutoffHours !== undefined &&
      rawCutoffHours !== "" &&
      Number.isFinite(Number(rawCutoffHours))
        ? Number(rawCutoffHours)
        : null;
    const refundEligibility =
      raw.refundEligibility ??
      raw.refund_eligibility ??
      raw.refundTerms ??
      null;

    const titleStr = typeof rawTitle === "string" ? rawTitle.trim() : "";
    const descriptionStr =
      typeof rawDescription === "string" ? rawDescription.trim() : "";
    const refundStr =
      typeof refundEligibility === "string" ? refundEligibility.trim() : "";
    const cutoffDateStr =
      cutoffDate instanceof Date
        ? cutoffDate.toISOString()
        : typeof cutoffDate === "string" && cutoffDate.trim()
          ? cutoffDate.trim()
          : null;

    const hasExplicitRefundableFlag = typeof raw.refundable === "boolean";
    const normalizedTypeKey = titleStr.toUpperCase().replace(/[\s-]+/g, "_");
    const typePreset = normalizedTypeKey ? POLICY_PRESETS[normalizedTypeKey] : null;

    if (
      !titleStr &&
      !descriptionStr &&
      !refundStr &&
      !cutoffDateStr &&
      cutoffHours === null &&
      !hasExplicitRefundableFlag
    ) {
      return null;
    }

    const title =
      typePreset?.title ||
      titleStr ||
      (raw.refundable === false ? "No refund" : "Cancellation policy");
    const description =
      descriptionStr ||
      typePreset?.description ||
      (raw.refundable === false
        ? "This reservation is non-refundable."
        : raw.refundable === true
          ? "Refundable up to the specified cutoff time."
          : "");

    return {
      available: true,
      title,
      description,
      cutoffDate: cutoffDateStr,
      cutoffHours,
      refundEligibility: refundStr || null,
    };
  }

  return null;
}

/**
 * Extracts cancellation policy across listing, unit, and property objects in priority order.
 * Returns normalized policy object or `null` if none exists.
 */
export function extractCancellationPolicy({ listing, unit, property } = {}) {
  for (const source of [listing, unit, property]) {
    const candidate = findRawCandidate(source);
    const normalized = normalizeCancellationPolicy(candidate);
    if (normalized) return normalized;
  }
  return null;
}
