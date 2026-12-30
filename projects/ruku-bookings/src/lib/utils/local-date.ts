// Booking dates are calendar days, not instants. The date picker gives local midnight, and the
// API stores and returns dates without a zone ("2027-02-15T00:00:00", read as local midnight).
// Date.toISOString() and JSON.stringify(Date) convert to UTC first, which moves the day for
// anyone east of UTC: midnight on the 15th in India is 18:30 on the 14th in UTC, so a customer
// there was offered, and booked, the day before the one they picked.

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar day of `date` as YYYY-MM-DD. */
export function toLocalYMD(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `date` as local wall-clock time with no zone (YYYY-MM-DDTHH:mm:ss), the form the API stores. */
export function toLocalDateTime(date: Date): string {
  return `${toLocalYMD(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** A copy of a request body with every Date replaced by its local wall-clock time. */
export function withLocalDates<T>(value: T): T {
  if (value instanceof Date) return toLocalDateTime(value) as unknown as T;
  if (Array.isArray(value)) return value.map(withLocalDates) as unknown as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, withLocalDates(v)])
    ) as T;
  }
  return value;
}
