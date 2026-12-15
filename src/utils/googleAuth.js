// Google Authentication Provider
// Supports:
// 1. Official Google Identity Services (GIS) OAuth2 (accounts.google.com)
// 2. Supabase Google OAuth
// 3. Fallback Demo Session when Google Client ID is not yet provided

const SESSION_STORAGE_KEY = 'chene_user_session_v1';
const CLIENT_ID_STORAGE_KEY = 'chene_google_client_id';

// Default Google Cloud OAuth2 Client ID
export const DEFAULT_GOOGLE_CLIENT_ID = '126992896813-pqf3fq9sqqq3n798qcj8groiauik8t7p.apps.googleusercontent.com';

export function getGoogleClientId() {
  return (
    import.meta.env?.VITE_GOOGLE_CLIENT_ID ||
    localStorage.getItem(CLIENT_ID_STORAGE_KEY) ||
    DEFAULT_GOOGLE_CLIENT_ID
  );
}

export function setGoogleClientId(clientId) {
  if (clientId) {
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, clientId.trim());
  } else {
    localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
  }
}

export function isRealGoogleAuthConfigured() {
  return Boolean(getGoogleClientId());
}

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function saveUserSession(user) {
  try {
    if (user) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch (e) {}
}

function waitForGoogleSDK(timeoutMs = 3000) {
  if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const start = Date.now();
    const interval = setInterval(() => {
      if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
        clearInterval(interval);
        resolve(true);
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(interval);
        resolve(false);
      }
    }, 50);
  });
}

// Opens the real accounts.google.com OAuth popup using Google Identity Services
export async function signInWithRealGoogleOAuth() {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('MISSING_CLIENT_ID');
  }

  const isLoaded = await waitForGoogleSDK();
  if (!isLoaded || !window.google?.accounts?.oauth2) {
    throw new Error('GOOGLE_SDK_NOT_LOADED');
  }

  return new Promise((resolve, reject) => {
    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'email profile openid',
        callback: async (tokenResponse) => {
          if (tokenResponse.error) {
            if (tokenResponse.error === 'popup_closed_by_user') {
              return reject(new Error('POPUP_CLOSED'));
            }
            return reject(new Error(tokenResponse.error_description || tokenResponse.error));
          }

          try {
            // Fetch real user info from Google's UserInfo endpoint
            const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
            });

            if (!res.ok) {
              throw new Error('Failed to retrieve Google profile from Google API');
            }

            const googleData = await res.json();
            const realProfile = {
              id: googleData.sub,
              name: googleData.name,
              email: googleData.email,
              picture: googleData.picture || '/default-avatar.jpg',
              authProvider: 'google',
              verified: Boolean(googleData.email_verified),
              role: 'Collection Curator',
              accessToken: tokenResponse.access_token,
              lastLogin: new Date().toISOString()
            };

            saveUserSession(realProfile);

            // Sync with local server
            fetch('/api/auth/google', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(realProfile)
            }).catch(() => {});

            resolve(realProfile);
          } catch (err) {
            reject(err);
          }
        }
      });

      // Launch the official Google account chooser popup window
      client.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      reject(err);
    }
  });
}

// Fallback demo sign-in for development without Google Cloud Console setup
export async function signInWithDemoGoogle(customEmail = null) {
  const email = customEmail || 'claire.gardener@gmail.com';
  const nameParts = email.split('@')[0].split('.');
  const displayName = nameParts.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');

  const demoProfile = {
    id: `google-${Date.now()}`,
    name: displayName,
    email: email,
    picture: '/default-avatar.jpg',
    authProvider: 'google',
    verified: true,
    isDemo: true,
    role: 'Collection Curator',
    lastLogin: new Date().toISOString()
  };

  try {
    await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(demoProfile)
    });
  } catch (e) {}

  saveUserSession(demoProfile);
  return demoProfile;
}

// Unified Google Sign-in helper
export async function signInWithGoogle() {
  return signInWithRealGoogleOAuth();
}

export function signOutGoogle() {
  saveUserSession(null);
  localStorage.removeItem('cyber_operator_session');
}
