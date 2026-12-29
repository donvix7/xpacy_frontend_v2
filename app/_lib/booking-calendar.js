import {
  differenceInCalendarDays,
  eachDayOfInterval,
  isAfter,
  isBefore,
  isSameDay,
  parse,
  startOfDay,
  subDays,
} from "date-fns";

export const UNAVAILABLE_DAY_CLASSNAME =
  "!opacity-100 [&>button]:bg-red-500/15 [&>button]:text-red-600 dark:[&>button]:bg-red-500/20 dark:[&>button]:text-red-400 [&>button]:line-through [&>button]:decoration-red-500/80 [&>button]:font-semibold [&>button]:border [&>button]:border-red-500/30";

const IGNORED_BOOKING_STATUSES = new Set([
  "CANCELLED",
  "CANCELED",
  "REJECTED",
  "DECLINED",
]);

const UNAVAILABLE_ARRAY_KEYS = [
  "unavailableDates",
  "unavailable_dates",
  "blockedDates",
  "blocked_dates",
  "blackoutDates",
  "blackout_dates",
  "bookedDates",
  "booked_dates",
  "disabledDates",
  "disabled_dates",
];

const ISO_DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MIDNIGHT_UTC_RE = /^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.0+)?Z$/;
const DMY_DATE_KEY_RE = /^(\d{2})-(\d{2})-(\d{4})$/;
const UNAVAILABLE_STATUS_VALUES = new Set([
  "unavailable",
  "booked",
  "blocked",
  "reserved",
  "occupied",
  "disabled",
  "maintenance",
]);

export function parseCalendarDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : startOfDay(value);
  }
  const str = String(value).trim();
  if (!str) return null;

  const isoMatch = ISO_DATE_KEY_RE.exec(str) || ISO_MIDNIGHT_UTC_RE.exec(str);
  if (isoMatch) {
    const localDate = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3])
    );
    return Number.isNaN(localDate.getTime()) ? null : startOfDay(localDate);
  }

  if (DMY_DATE_KEY_RE.test(str)) {
    const parsed = parse(str, "dd-MM-yyyy", new Date());
    return Number.isNaN(parsed.getTime()) ? null : startOfDay(parsed);
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : startOfDay(parsed);
}

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dedupeCalendarDates(dates) {
  if (!Array.isArray(dates) || dates.length === 0) return [];
  const seen = new Set();
  const result = [];
  for (const raw of dates) {
    const date = parseCalendarDate(raw);
    if (!date) continue;
    const key = toDateKey(date);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(date);
  }
  return result;
}

function expandDateEntry(entry) {
  if (!entry) return [];
  if (entry instanceof Date || typeof entry === "string" || typeof entry === "number") {
    const single = parseCalendarDate(entry);
    return single ? [single] : [];
  }
  if (typeof entry === "object") {
    const start = parseCalendarDate(
      entry.from ??
        entry.start ??
        entry.startDate ??
        entry.start_date ??
        entry.checkIn ??
        entry.check_in ??
        entry.date
    );
    const end = parseCalendarDate(
      entry.to ??
        entry.end ??
        entry.endDate ??
        entry.end_date ??
        entry.checkOut ??
        entry.check_out ??
        entry.date
    );
    if (!start && !end) return [];
    const rangeStart = start || end;
    const rangeEnd = end || start;
    if (rangeEnd < rangeStart) return [rangeStart];
    return eachDayOfInterval({ start: rangeStart, end: rangeEnd });
  }
  return [];
}

export function extractUnavailableDatesFromBookings(bookings, unitId = "") {
  if (!Array.isArray(bookings) || bookings.length === 0) return [];
  const cleanUnitId = String(unitId || "").trim();

  const dates = bookings.flatMap((booking) => {
    if (!booking || typeof booking !== "object") return [];
    const status = String(booking.status || booking.bookingStatus || "")
      .trim()
      .toUpperCase();
    if (IGNORED_BOOKING_STATUSES.has(status)) return [];

    const bookingUnitId = String(
      booking.unitId || booking.unit?.id || booking.unit?._id || ""
    ).trim();
    if (cleanUnitId && bookingUnitId && bookingUnitId !== cleanUnitId) {
      return [];
    }

    const start = parseCalendarDate(
      booking.checkIn ||
        booking.check_in ||
        booking.startDate ||
        booking.start_date
    );
    const end = parseCalendarDate(
      booking.checkOut ||
        booking.check_out ||
        booking.endDate ||
        booking.end_date
    );

    if (!start && !end) return [];
    const rangeStart = start || end;
    const rangeEnd = end || start;
    if (rangeEnd < rangeStart) return [rangeStart];

    return eachDayOfInterval({ start: rangeStart, end: rangeEnd });
  });

  return dedupeCalendarDates(dates);
}

export function extractUnavailableDatesFromBlockedDates(blockedDates) {
  if (!Array.isArray(blockedDates) || blockedDates.length === 0) return [];
  const expanded = [];
  for (const item of blockedDates) {
    if (!item || typeof item !== "object") continue;
    const start = parseCalendarDate(item.startDate || item.start_date);
    const end = parseCalendarDate(item.endDate || item.end_date);
    if (!start) continue;
    if (!end) {
      expanded.push(start);
      continue;
    }
    const diff = differenceInCalendarDays(end, start);
    if (diff <= 0) {
      expanded.push(start);
      continue;
    }
    const lastBlocked = diff >= 1 ? subDays(end, 1) : start;
    expanded.push(...eachDayOfInterval({ start, end: lastBlocked }));
  }
  return dedupeCalendarDates(expanded);
}

export function extractAvailabilityConstraints(
  availability,
  { availableFrom = null, expiresAt = null } = {}
) {
  const availObj =
    availability && typeof availability === "object" && !Array.isArray(availability)
      ? availability
      : null;

  const minAvailableDate = parseCalendarDate(
    availableFrom ||
      availObj?.availableFrom ||
      availObj?.available_from ||
      availObj?.from ||
      availObj?.startDate ||
      availObj?.start_date
  );

  const maxAvailableDate = parseCalendarDate(
    availObj?.availableTo ||
      availObj?.available_to ||
      availObj?.availableUntil ||
      availObj?.available_until ||
      availObj?.to ||
      availObj?.endDate ||
      availObj?.end_date ||
      expiresAt
  );

  const collected = [];

  if (availObj) {
    for (const key of UNAVAILABLE_ARRAY_KEYS) {
      const list = availObj[key];
      if (!Array.isArray(list)) continue;
      for (const entry of list) {
        collected.push(...expandDateEntry(entry));
      }
    }

    for (const [key, value] of Object.entries(availObj)) {
      if (!ISO_DATE_KEY_RE.test(key) && !DMY_DATE_KEY_RE.test(key)) continue;
      const isMarkedUnavailable =
        value === false ||
        (typeof value === "string" &&
          UNAVAILABLE_STATUS_VALUES.has(value.trim().toLowerCase())) ||
        (value &&
          typeof value === "object" &&
          (value.available === false ||
            value.isAvailable === false ||
            (typeof value.status === "string" &&
              UNAVAILABLE_STATUS_VALUES.has(value.status.trim().toLowerCase()))));
      if (isMarkedUnavailable) {
        const parsedKeyDate = parseCalendarDate(key);
        if (parsedKeyDate) collected.push(parsedKeyDate);
      }
    }
  }

  return {
    minAvailableDate,
    maxAvailableDate,
    unavailableDates: dedupeCalendarDates(collected),
  };
}

export function buildDisabledDayMatchers({
  minDate = null,
  maxDate = null,
  unavailableDates = [],
} = {}) {
  const matchers = [];
  if (minDate) matchers.push({ before: startOfDay(minDate) });
  if (maxDate) matchers.push({ after: startOfDay(maxDate) });
  if (Array.isArray(unavailableDates) && unavailableDates.length > 0) {
    matchers.push(...dedupeCalendarDates(unavailableDates));
  }
  return matchers;
}

export function isDateUnavailable(
  date,
  { minDate = null, maxDate = null, unavailableDates = [] } = {}
) {
  const target = parseCalendarDate(date);
  if (!target) return true;
  if (minDate && isBefore(target, startOfDay(minDate))) return true;
  if (maxDate && isAfter(target, startOfDay(maxDate))) return true;
  if (
    Array.isArray(unavailableDates) &&
    unavailableDates.some((blocked) => isSameDay(blocked, target))
  ) {
    return true;
  }
  return false;
}

export function rangeContainsUnavailableDate(from, to, constraints = {}) {
  const start = parseCalendarDate(from);
  const end = parseCalendarDate(to);
  if (!start || !end) return false;
  const rangeStart = start <= end ? start : end;
  const rangeEnd = start <= end ? end : start;
  const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
  return days.some((day) => isDateUnavailable(day, constraints));
}
