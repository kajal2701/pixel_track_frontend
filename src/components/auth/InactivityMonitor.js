import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  clearAuthSession,
  ensureActivityInitialized,
  getLoginRoute,
  isSessionExpired,
  touchActivity,
} from '../../utils/authSession';

const ACTIVITY_EVENTS = [
  'mousedown',
  'mousemove',
  'keydown',
  'scroll',
  'touchstart',
  'click',
];

const CHECK_INTERVAL_MS = 30 * 1000;

/**
 * Monitors user activity while authenticated and logs out after 8 hours of inactivity.
 */
const InactivityMonitor = () => {
  const navigate = useNavigate();
  const hasLoggedOutRef = useRef(false);

  const performAutoLogout = useCallback(() => {
    if (hasLoggedOutRef.current) return;
    hasLoggedOutRef.current = true;

    const prevUserType = clearAuthSession();
    toast.error('You have been logged out due to 8 hours of inactivity.', {
      id: 'inactivity-logout',
    });
    navigate(getLoginRoute(prevUserType), { replace: true });
  }, [navigate]);

  useEffect(() => {
    if (!localStorage.getItem('userType')) return undefined;

    hasLoggedOutRef.current = false;
    ensureActivityInitialized();

    if (isSessionExpired()) {
      performAutoLogout();
      return undefined;
    }

    const handleActivity = () => {
      if (isSessionExpired()) {
        performAutoLogout();
        return;
      }
      touchActivity();
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') {
        return;
      }
      if (isSessionExpired()) {
        performAutoLogout();
      }
    };

    const handleStorage = (event) => {
      if (event.key === 'userType' && event.newValue === null) {
        if (!hasLoggedOutRef.current) {
          hasLoggedOutRef.current = true;
          navigate(getLoginRoute(event.oldValue), { replace: true });
        }
      } else if (event.key === null && !localStorage.getItem('userType')) {
        if (!hasLoggedOutRef.current) {
          hasLoggedOutRef.current = true;
          navigate('/login', { replace: true });
        }
      }
    };

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, handleActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorage);

    const intervalId = window.setInterval(() => {
      if (isSessionExpired()) {
        performAutoLogout();
      }
    }, CHECK_INTERVAL_MS);

    return () => {
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, handleActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorage);
      window.clearInterval(intervalId);
    };
  }, [navigate, performAutoLogout]);

  return null;
};

export default InactivityMonitor;
