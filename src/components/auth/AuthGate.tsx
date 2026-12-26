import React, { useState } from 'react';
import { AlertCircle, Loader2, Lock, ShieldAlert } from 'lucide-react';
import { ROLE_LABELS, useAuth, type AppRole } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import { ContinueWithGoogleButton } from './ContinueWithGoogleButton';

export function AuthGate({
  children,
  allowedRoles,
  title = 'Sign in required',
  description = 'This area contains private account data or protected workspace controls.',
}: {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
  title?: string;
  description?: string;
}) {
  const { user, loading, backendAvailable, demoLogin } = useAuth();
  const { navigate, notify } = useNexus();
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center text-sm text-[#6B7280]">
        Verifying session…
      </div>
    );
  }

  if (!user) {
    const handleDemo = async () => {
      setDemoLoading(true);
      setGoogleError(null);
      try {
        const res = await demoLogin();
        if (res.ok) {
          notify('Demo mode active — ABC Technologies [DEMO]');
        } else {
          setGoogleError(res.error || 'Could not start demo session.');
        }
      } finally {
        setDemoLoading(false);
      }
    };

    return (
      <div className="max-w-md mx-auto my-8 bg-white text-[#111827] border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-12 h-12 mx-auto rounded-xl bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center">
          <Lock className="w-5 h-5 text-[#2563EB]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-xl font-bold text-[#111827]">{title}</h2>
          <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">{description}</p>
        </div>

        {!backendAvailable && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 text-left leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <span>
              Static frontend preview detected: account sessions and SQLite storage require the Node.js backend (<code className="font-mono">server.ts</code>) or <code className="font-mono">VITE_API_BASE_URL</code>.
            </span>
          </div>
        )}

        {googleError && (
          <div role="alert" className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] text-left">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{googleError}</span>
          </div>
        )}

        <button
          type="button"
          disabled={demoLoading}
          onClick={handleDemo}
          className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {demoLoading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Continue with Demo Workspace (ABC Technologies)</span>
        </button>

        <ContinueWithGoogleButton
          variant="bordered"
          onResult={(ok, err) => {
            if (ok) {
              setGoogleError(null);
              notify('Signed in with Google');
            } else if (err && err !== 'Sign-in window closed.') {
              setGoogleError(err);
            }
          }}
        />

        <div className="flex items-center gap-3 text-[11px] text-[#6B7280]">
          <div className="flex-1 border-t border-[#E5E7EB]" />
          <span>or sign in with email</span>
          <div className="flex-1 border-t border-[#E5E7EB]" />
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full sm:flex-1 min-h-[40px] px-5 py-2 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111827] text-sm font-medium transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="w-full sm:flex-1 min-h-[40px] px-5 py-2 rounded-xl border border-[#E5E7EB] hover:bg-[#F9FAFB] text-[#111827] text-sm font-medium transition-colors cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="max-w-lg mx-auto my-8 bg-white border border-red-200 rounded-2xl p-6 sm:p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-red-50 border border-red-200 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5 text-[#DC2626]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-bold text-[#111827]">Restricted Access</h2>
          <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
            Your current server-verified role is <strong>{ROLE_LABELS[user.role]}</strong>. This section requires{' '}
            <strong>{allowedRoles.map((r) => ROLE_LABELS[r]).join(' or ')}</strong> privileges.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/account')}
          className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
        >
          Open My Account
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
