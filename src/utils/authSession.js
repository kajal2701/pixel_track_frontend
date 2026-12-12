export const INACTIVITY_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours

export const ACTIVITY_THROTTLE_MS = 30 * 1000; // 30 seconds

const LAST_ACTIVITY_KEY = 'lastActivityAt';

/**
 * Returns the login path for the given userType.
 * @param {string|null} userType
 * @returns {string}
 */
export const getLoginRoute = (userType) =>
  userType === 'admin' ? '/admin-login' : '/login';

/**
 * Persists authenticated session state and initializes lastActivityAt.
 * @param {{ userType: 'admin'|'customer', userData: object }} params
 */
export const setAuthSession = ({ userType, userData }) => {
  localStorage.setItem('userType', userType);
  localStorage.setItem('isAuthenticated', 'true');

  if (userType === 'admin') {
    localStorage.setItem('adminData', JSON.stringify(userData));
    localStorage.setItem('userRole', userData.role || '');
    localStorage.removeItem('customerData');
  } else if (userType === 'customer') {
    localStorage.setItem('customerData', JSON.stringify(userData));
    localStorage.setItem('userRole', 'customer');
    localStorage.removeItem('adminData');
  }

  localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
};

/**
 * Updates stored user/customer profile object in localStorage without resetting session state.
 * @param {{ userType: 'admin'|'customer', userData: object }} params
 */
export const updateAuthUserData = ({ userType, userData }) => {
  if (!userData) return;
  if (userType === 'admin') {
    localStorage.setItem('adminData', JSON.stringify(userData));
    if (userData.role) {
      localStorage.setItem('userRole', userData.role);
    }
  } else if (userType === 'customer') {
    localStorage.setItem('customerData', JSON.stringify(userData));
  }
};

/**
 * Clears all session keys from localStorage and returns the previous userType.
 * @returns {string|null}
 */
export const clearAuthSession = () => {
  const previousUserType = localStorage.getItem('userType');

  localStorage.removeItem('userType');
  localStorage.removeItem('isAuthenticated');
  localStorage.removeItem('adminData');
  localStorage.removeItem('customerData');
  localStorage.removeItem('userRole');
  localStorage.removeItem(LAST_ACTIVITY_KEY);

  return previousUserType;
};

/**
 * Initializes lastActivityAt once for existing sessions created before inactivity tracking.
 */
export const ensureActivityInitialized = () => {
  if (!localStorage.getItem('userType')) return;
  if (localStorage.getItem(LAST_ACTIVITY_KEY) === null) {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  }
};

/**
 * Updates lastActivityAt in localStorage, throttled to avoid excessive writes.
 * @param {boolean} [force=false]
 */
export const touchActivity = (force = false) => {
  if (!localStorage.getItem('userType')) return;

  const now = Date.now();
  if (!force) {
    const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
    const last = raw ? Number(raw) : 0;
    if (Number.isFinite(last) && last > 0 && now - last < ACTIVITY_THROTTLE_MS) {
      return;
    }
  }

  localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
};

/**
 * Pure check for whether the current session has exceeded the 8-hour inactivity limit.
 * @returns {boolean}
 */
export const isSessionExpired = () => {
  if (!localStorage.getItem('userType')) return false;

  const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
  if (raw === null) return false;

  const last = Number(raw);
  if (!Number.isFinite(last) || last <= 0) return true;

  return Date.now() - last >= INACTIVITY_TIMEOUT_MS;
};
