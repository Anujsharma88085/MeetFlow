export function Logo({ size = 'md', showWordmark = true }) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-9 w-9' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} rounded-lg bg-emerald-600 flex items-center justify-center shadow-xs text-white shrink-0`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4"
        >
          <path d="M4 12h2" />
          <path d="M8 7v10" />
          <path d="M12 4v16" />
          <path d="M16 9v6" />
          <path d="M20 12h0" />
        </svg>
      </div>
      {showWordmark && (
        <span className={`${textSize} font-semibold tracking-tight text-slate-900`}>
          Meet<span className="text-emerald-600">Flow</span>
        </span>
      )}
    </div>
  );
}
