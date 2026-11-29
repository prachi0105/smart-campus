import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';

const PASSWORD_CHECKS = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'One number', test: (p) => /\d/.test(p) },
  { label: 'One special character', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export default function Register() {
  const { isAuthenticated, authLoading, registerUser } = useAppState();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const passwordResults = useMemo(
    () => PASSWORD_CHECKS.map((rule) => ({ ...rule, passed: rule.test(form.password) })),
    [form.password]
  );

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();

    if (name.length < 2) {
      setErrorMsg('Full name must be at least 2 characters.');
      return;
    }
    if (!email || !email.includes('@')) {
      setErrorMsg('Please enter a valid campus email address.');
      return;
    }
    if (passwordResults.some((r) => !r.passed)) {
      setErrorMsg('Please satisfy all password strength requirements.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await registerUser({
        name,
        email,
        phone: form.phone.trim(),
        password: form.password,
      });
      toast.success('Account created! Welcome to Smart Campus.');
      navigate('/', { replace: true });
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      const msg =
        (Array.isArray(apiErrors) && apiErrors[0]?.message) ||
        err.response?.data?.message ||
        'Registration failed. Please check your details.';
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
              Student &amp; Campus Onboarding
            </p>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 flex flex-col gap-5">
          <span className="inline-flex w-fit items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-sky-200 font-label text-label-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Self-Service Registration
          </span>
          <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-white text-balance">
            Join Your Campus Digital Workspace.
          </h1>
          <p className="font-body text-body-lg text-sidebar-muted max-w-md text-pretty">
            Create your student account to view campus notices, scan asset QR tags, and track
            authorized equipment assignments.
          </p>
        </div>

        <p className="relative z-10 font-label text-label-sm text-sidebar-muted">
          Privileged roles are provisioned by Campus Administrators.
        </p>
      </aside>

      {/* Right Form Panel */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 shadow-md animate-fade-up">
          <div className="mb-6">
            <h2 className="font-headline text-headline-lg text-light-on-surface">
              Create your account
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Register with your campus email to get started.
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
              <label htmlFor="reg-name" className="font-label text-label-md text-light-on-surface">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="Priya Sharma"
                className="w-full px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="reg-email" className="font-label text-label-md text-light-on-surface">
                Campus Email
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="priya.sharma@smartcampus.edu"
                className="w-full px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="reg-phone" className="font-label text-label-md text-light-on-surface">
                Phone Number <span className="text-light-outline font-body">(Optional)</span>
              </label>
              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="+91 98450 00000"
                className="w-full px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="reg-password"
                className="font-label text-label-md text-light-on-surface"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => updateField('password', e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full px-3.5 pr-11 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary"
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

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {passwordResults.map((rule) => (
                  <div
                    key={rule.label}
                    className={`flex items-center gap-1.5 font-label text-[11px] ${
                      rule.passed ? 'text-success' : 'text-light-outline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      {rule.passed ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    <span>{rule.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="reg-confirm"
                className="font-label text-label-md text-light-on-surface"
              >
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={(e) => updateField('confirmPassword', e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full px-3.5 pr-11 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-body-md text-light-on-surface placeholder:text-light-outline focus:outline-none focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary/30 focus:border-light-primary"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-light-outline hover:text-light-on-surface"
                >
                  <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                    {showConfirm ? 'visibility_off' : 'visibility'}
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
                  <span>Creating account...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    person_add
                  </span>
                  <span>Create Account</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-light-outline-variant text-center">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
