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
