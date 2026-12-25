export function Spinner({
  label,
  dark = false,
}: {
  label?: string;
  dark?: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div
        className={`h-9 w-9 animate-spin rounded-full border-3 ${
          dark
            ? 'border-slate-700 border-t-orange-500'
            : 'border-orange-200 border-t-orange-600'
        }`}
      />
      {label && (
        <p className={`text-sm font-medium ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
          {label}
        </p>
      )}
    </div>
  );
}
