export const EVENT_CATEGORIES = ['concert', 'conference', 'theatre', 'sports', 'comedy', 'festival'];

export function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatPrice(amount) {
  return `₹${Number(amount).toFixed(2)}`;
}

export function toIsoDateTime(value) {
  if (!value) return '';
  return value.length === 16 ? `${value}:00` : value;
}

function pluralize(count, unit) {
  return `${count} ${count === 1 ? unit : `${unit}s`}`;
}

export function formatCountdown(eventDateTime, now = new Date()) {
  const diffMs = new Date(eventDateTime).getTime() - now.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return null;
  }

  const totalMinutes = Math.max(1, Math.floor(diffMs / 60000));
  if (totalMinutes < 60) {
    return `Starts in ${pluralize(totalMinutes, 'minute')}`;
  }

  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0
      ? `Starts in ${pluralize(days, 'day')} ${pluralize(hours, 'hour')}`
      : `Starts in ${pluralize(days, 'day')}`;
  }

  return minutes > 0
    ? `Starts in ${pluralize(hours, 'hour')} ${pluralize(minutes, 'minute')}`
    : `Starts in ${pluralize(hours, 'hour')}`;
}
