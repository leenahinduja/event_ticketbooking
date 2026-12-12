export function AlertBanner({ type = 'error', message }) {
  if (!message) return null;

  const isError = type === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm ${
        isError
          ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
      }`}
    >
      {message}
    </div>
  );
}

export function StatePanel({ message }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-slate-400">
      {message}
    </div>
  );
}
