import { Link, useNavigate } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';

export default function Unauthorized() {
  const { currentUser, isAuthenticated, logoutUser } = useAppState();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await logoutUser();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen campus-grid-bg flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-8 shadow-md text-center flex flex-col items-center gap-4 animate-fade-up">
        <div className="w-16 h-16 rounded-2xl bg-light-error-container text-light-on-error-container flex items-center justify-center">
          <span className="material-symbols-outlined text-[34px]" aria-hidden="true">
            gpp_bad
          </span>
        </div>

        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-light-error-container/70 text-light-on-error-container font-mono text-mono-sm mb-2">
            403 · Access Restricted
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            You do not have permission to view this page
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-2">
            {currentUser?.role
              ? `Your current role (${currentUser.role}) is not authorized for this module.`
              : 'Your account does not have sufficient privileges for this resource.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to={isAuthenticated ? '/' : '/login'}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-label text-label-lg shadow-sm hover:shadow-md transition-all"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>{isAuthenticated ? 'Back to Dashboard' : 'Go to Login'}</span>
          </Link>

          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                logout
              </span>
              <span>Sign Out</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
