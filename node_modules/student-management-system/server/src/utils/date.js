/**
 * Normalizes a date string (YYYY-MM-DD or ISO) or Date object to UTC midnight
 * so compound unique indexes on (course, student, date) behave consistently.
 */
export function normalizeToUtcDay(value) {
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }

  if (typeof value === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      return new Date(Date.UTC(year, month, day));
    }
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

export function formatDateKey(date) {
  const normalized = normalizeToUtcDay(date);
  return normalized ? normalized.toISOString().slice(0, 10) : '';
}
