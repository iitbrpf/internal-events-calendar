import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  getMicrosoftSignInError,
  sendPasswordResetEmail,
  signInWithMicrosoft,
} from '../../services/authService';
import { getHomePathForProfile } from '../../utils/permissions';

function MicrosoftLogo() {
  return (
    <svg viewBox="0 0 21 21" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path fill="#f25022" d="M0 0h10v10H0z" />
      <path fill="#7fba00" d="M11 0h10v10H11z" />
      <path fill="#00a4ef" d="M0 11h10v10H0z" />
      <path fill="#ffb900" d="M11 11h10v10H11z" />
    </svg>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { profile, loading: authLoading, login, authNotice, clearAuthNotice } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [openingMicrosoft, setOpeningMicrosoft] = useState(false);
  const [error, setError] = useState(getMicrosoftSignInError);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    if (!authLoading && profile?.role) {
      navigate(getHomePathForProfile(profile), { replace: true });
    }
  }, [authLoading, profile, navigate]);

  // Drop the error details from the address so a refresh does not show them again
  useEffect(() => {
    if (/[?#&]error=/.test(window.location.href)) {
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  // Coming back from Microsoft with the browser's Back button restores this page as it was
  useEffect(() => {
    const reset = (e) => {
      if (e.persisted) setOpeningMicrosoft(false);
    };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  const handleMicrosoft = async () => {
    setError(null);
    setSuccessMsg(null);
    clearAuthNotice();
    setOpeningMicrosoft(true);
    try {
      await signInWithMicrosoft();
    } catch (err) {
      setError(err.message);
      setOpeningMicrosoft(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    clearAuthNotice();

    if (!email.trim() || !password) {
      setError('Please enter both your institutional email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loadedProfile = await login(email, password);
      navigate(getHomePathForProfile(loadedProfile), { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!email.trim()) {
      setError('Please enter your authorized institutional email address.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(email);
      setSuccessMsg(
        'If an authorized account exists for this email, a password reset link has been sent.'
      );
    } catch (err) {
      setError(err.message || 'Unable to process password reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7fb] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-5 navy-grid-surface relative flex-col justify-between p-12 text-white">
        <div>
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="rounded-xl bg-white px-2.5 py-1.5 shadow-xs">
              <img
                src="https://marketingandbusinessdevelopment-iitbrp.s3.ap-south-1.amazonaws.com/aspire-website-revamp-media/public/brand-logo/aspire-logo.png"
                alt="ASPIRE Logo"
                className="h-7 w-auto object-contain"
              />
            </div>
            <span className="text-base font-extrabold tracking-tight">
              ASPIRE&apos;s Event Calendar
            </span>
          </Link>

          <div className="mt-16">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#fce7f0]">
              Internal Portal
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight">
              Institutional Event Management, Simplified.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Coordinate workshops, conferences, and leadership schedules from one secure,
              role-managed calendar platform.
            </p>
          </div>

          <ul className="mt-10 space-y-4 text-xs text-slate-200">
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <Sparkles className="h-3.5 w-3.5 text-[#fce7f0]" />
              </div>
              <div>
                <p className="font-bold text-white">Direct Calendar Publishing</p>
                <p className="mt-0.5 text-slate-300">
                  Real-time synchronization between internal teams and the public calendar.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <ShieldCheck className="h-3.5 w-3.5 text-[#fce7f0]" />
              </div>
              <div>
                <p className="font-bold text-white">Database-Enforced Security</p>
                <p className="mt-0.5 text-slate-300">
                  Row Level Security, granular privileges, and automatic audit logging.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <p className="text-[11px] text-slate-400">
          Authorized institutional staff only • Asia/Kolkata (IST)
        </p>
      </div>

      {/* Right Sign-In Form */}
      <div className="lg:col-span-7 flex flex-col justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5f6c80] hover:text-[#1b2e4b] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Public Calendar</span>
            </Link>
          </div>

          <div className="institutional-card p-7 sm:p-9">
            <div className="mb-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#b85478]">
                Internal Event Portal
              </p>
              <h1 className="mt-1.5 text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#1b2e4b]">
                {mode === 'login' ? 'Welcome back' : 'Reset Password'}
              </h1>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5f6c80]">
                {mode === 'login'
                  ? 'Sign in with your work account.'
                  : 'Enter your institutional email address to receive a secure password reset link.'}
              </p>
            </div>

            {(error || authNotice) && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{error || authNotice}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  disabled={openingMicrosoft || authLoading}
                  onClick={handleMicrosoft}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#8c8c8c] bg-white py-3 text-sm font-semibold text-[#5e5e5e] hover:bg-[#f8f9fc] disabled:opacity-60 cursor-pointer"
                >
                  <MicrosoftLogo />
                  <span>{openingMicrosoft ? 'Opening Microsoft...' : 'Sign in with Microsoft'}</span>
                </button>

                <div className="my-5 flex items-center gap-3 text-xs text-[#64748b]">
                  <span className="h-px flex-1 bg-[#e5e9f0]" />
                  or use your password
                  <span className="h-px flex-1 bg-[#e5e9f0]" />
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="email"
                      className="block text-xs font-bold text-[#1b2e4b] mb-1.5"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a94a6]" />
                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@organization.edu"
                        className="w-full rounded-xl border border-[#dfe4ed] bg-[#fafbfd] py-2.5 pl-10 pr-3.5 text-sm text-[#1b2e4b] placeholder:text-[#9aa5b6] focus:border-[#1b2e4b] focus:bg-white focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="password"
                        className="block text-xs font-bold text-[#1b2e4b]"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className="text-xs font-bold text-[#b85478] hover:text-[#963f5f] cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a94a6]" />
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-[#dfe4ed] bg-[#fafbfd] py-2.5 pl-10 pr-10 text-sm text-[#1b2e4b] placeholder:text-[#9aa5b6] focus:border-[#1b2e4b] focus:bg-white focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        title={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8a94a6] hover:text-[#1b2e4b] transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 w-full rounded-xl bg-[#1b2e4b] py-3 text-sm font-bold text-white shadow-xs transition-all hover:bg-[#2c4368] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>
              </>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-bold text-[#1b2e4b] mb-1.5"
                  >
                    Institutional Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a94a6]" />
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@organization.edu"
                      className="w-full rounded-xl border border-[#dfe4ed] bg-[#fafbfd] py-2.5 pl-10 pr-3.5 text-sm text-[#1b2e4b] placeholder:text-[#9aa5b6] focus:border-[#1b2e4b] focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#1b2e4b] py-3 text-sm font-bold text-white shadow-xs transition-all hover:bg-[#2c4368] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Sending link...' : 'Send Reset Link'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className="w-full rounded-xl border border-[#e5e9f0] py-2.5 text-xs font-bold text-[#475569] hover:bg-[#f8f9fc] cursor-pointer"
                >
                  Back to Sign In
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
