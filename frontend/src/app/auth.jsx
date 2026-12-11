import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { api, sessionEnded } from './api.js';
import { ErrorState } from '../components/states.jsx';

const currentUser = () => api.get('/auth/me').then(({ data }) => data, () => null);

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, loading: true, ended: false });
  const setUser = useCallback((user) => setState({ user, loading: false, ended: false }), []);

  const refresh = useCallback(async () => {
    const user = await currentUser();
    setUser(user);
    return user;
  }, [setUser]);
  useEffect(() => { currentUser().then(setUser); }, [setUser]);

  useEffect(() => {
    const ended = () => setState((old) => ({ user: null, loading: false, ended: Boolean(old.user) || old.ended }));
    sessionEnded.addEventListener('ended', ended);
    return () => sessionEnded.removeEventListener('ended', ended);
  }, []);

  const value = useMemo(() => ({
    ...state,
    setUser,
    refresh,
    can: (permission) => !permission || Boolean(state.user?.permissions.includes(permission)),
    signOut: async () => {
      await api.post('/auth/logout');
      setUser(null);
    },
  }), [state, setUser, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Wraps pages that need a signed-in user or a permission. This only decides
 * what to show. The server checks every request again.
 */
export function Guard({ permission, children = <Outlet /> }) {
  const { user, can, ended } = useAuth();
  const location = useLocation();
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}${ended ? '&ended=1' : ''}`} replace />;
  }
  if (!can(permission)) {
    return (
      <ErrorState
        title="You do not have access to this page"
        message="Your role does not include this permission. Ask a System Administrator if you need it."
      />
    );
  }
  return children;
}
