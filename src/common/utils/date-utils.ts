export function parseDateOnly(value: string, field: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${field} must use YYYY-MM-DD format`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error(`${field} is not a valid date`);
  }
  return date;
}

export function formatDateOnly(value: Date | string): string {
  return value instanceof Date
    ? value.toISOString().slice(0, 10)
    : value.slice(0, 10);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const start = parseDateOnly(checkIn, "checkIn").getTime();
  const end = parseDateOnly(checkOut, "checkOut").getTime();
  return Math.round((end - start) / 86_400_000);
}

export function datesOverlap(
  firstStart: string,
  firstEnd: string,
  secondStart: string,
  secondEnd: string,
): boolean {
  return firstStart < secondEnd && secondStart < firstEnd;
}

export function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10);
}

export function todayUtcDate(): Date {
  return parseDateOnly(todayDateOnly(), "today");
}
