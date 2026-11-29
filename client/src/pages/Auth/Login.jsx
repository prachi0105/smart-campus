import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';

export default function Login() {
  const { isAuthenticated, authLoading, loginUser } = useAppState();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!authLoading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid campus email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await loginUser({ email: cleanEmail, password });
      toast.success(`Welcome back, ${user?.name || 'User'}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Unable to sign in. Please verify your credentials.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen campus-grid-bg flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <aside className="lg:w-5/12 bg-sidebar text-on-sidebar p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-indigo-600/10 to-transparent pointer-events-none"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/30 ring-1 ring-white/15 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              school
            </span>
          </div>
          <div>
            <p className="font-headline text-headline-sm text-white leading-tight">Smart Campus</p>
            <p className="font-label text-label-sm text-sidebar-muted">
              Asset &amp; Operations Command
            </p>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 flex flex-col gap-5">
          <span className="inline-flex w-fit items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-sky-200 font-label text-label-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Enterprise RBAC Secured
          </span>
          <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-white text-balance">
            Unified Campus Asset, Lab &amp; Notice Control.
          </h1>
          <p className="font-body text-body-lg text-sidebar-muted max-w-md text-pretty">
            Track equipment lifecycles, QR audits, department allocations, maintenance queues, and
            digital notice boards from one secure portal.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2 max-w-md">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p className="font-title text-title-md text-white">14 Modules</p>
              <p className="font-body text-body-sm text-sidebar-muted">Role-scoped access</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p className="font-title text-title-md text-white">HttpOnly JWT</p>
              <p className="font-body text-body-sm text-sidebar-muted">Rotating refresh tokens</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 font-label text-label-sm text-sidebar-muted">
          Smart Campus &amp; Asset Management System
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 shadow-md animate-fade-up">
          <div className="mb-6">
            <h2 className="font-headline text-headline-lg text-light-on-surface">
              Sign in to your account
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Enter your campus credentials to access your dashboard.
            </p>
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/20 flex items-start gap-2.5"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
                error
              </span>
              <p className="font-body text-body-sm">{errorMsg}</p>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="login-email" className="font-label text-label-md text-light-on-surface">
                Campus Email
              </label>
              <div className="relative">
                <span
                  className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@smartcampus.edu"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="login-password"
                className="font-label text-label-md text-light-on-surface"
              >
                Password
              </label>
              <div className="relative">
                <span
                  className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-11 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-light-outline hover:text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-label text-label-lg shadow-md shadow-blue-600/20 hover:shadow-lg hover:shadow-blue-600/30 disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200"
            >
              {submitting ? (
                <>
                  <span
                    className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin"
                    aria-hidden="true"
                  />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    login
                  </span>
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-light-outline-variant text-center">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              New student on campus?{' '}
              <Link
                to="/register"
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
