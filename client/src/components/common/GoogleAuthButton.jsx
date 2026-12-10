import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getGoogleAuthUrl } from '../../services/api';

export function GoogleAuthButton({
  label = 'Continue with Google',
  redirectTo = '/dashboard',
  disabled = false,
}) {
  const [redirecting, setRedirecting] = useState(false);

  const handleClick = () => {
    if (redirecting || disabled) return;
    setRedirecting(true);
    window.location.assign(getGoogleAuthUrl(redirectTo));
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={redirecting || disabled}
      className="w-full h-10 px-4 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-medium inline-flex items-center justify-center gap-2.5 shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
    >
      {redirecting ? (
        <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
      ) : (
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.14H1.03v3.14C3.05 21.18 7.2 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.03 14.03A7.21 7.21 0 0 1 4.65 12c0-.7.12-1.39.38-2.03V6.83H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.17l4-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.2 0 3.05 2.82 1.03 6.83l4 3.14c.98-2.95 3.73-5.14 6.97-5.14Z"
          />
        </svg>
      )}
      <span>{redirecting ? 'Redirecting to Google...' : label}</span>
    </button>
  );
}
