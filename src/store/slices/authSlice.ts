import { createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { OtpVerification } from '../../types/auth'

// Not a token: only a hint that this browser has a session. The tokens live in
// HttpOnly cookies that scripts cannot read, so the app can't tell on its own
// whether one exists after a reload. The first API call settles it: a 401 that
// the refresh cookie can't fix signs the user out.
export const SESSION_STORAGE_KEY = 'freshflow.session'

// Keys an earlier version wrote tokens to; removed on load
const LEGACY_TOKEN_KEYS = ['freshflow.token', 'freshflow.refreshToken']

// A PRE_AUTH token only allows OTP verification; it is not a signed-in session
export const PRE_AUTH = 'PRE_AUTH'

// The code the user has to enter after login or forgot password
export type PendingVerification = OtpVerification & {
  // How long a code stays valid, in ms
  expiresIn: number
  // Epoch ms when the current code stops being valid
  expiresAt: number
  // Issued by OTP validation when the user must set a password next
  resetUuid?: string
  // Bearer token for the set-password call. Kept here, not as the session,
  // so the user isn't treated as signed in before the password is set
  resetToken?: string
  // Forgot password: the code the user typed, sent with the new password
  resetCode?: string
}

type AuthState = {
  // A session exists (its tokens are in cookies). Set once the OTP is accepted
  authenticated: boolean
  // Short-lived token from /auth/login that only lets the OTP step through.
  // Memory only: never written to storage, gone on reload
  preAuthToken: string | null
  // "Remember this workstation": keep the session hint after the browser closes
  remember: boolean
  verification: PendingVerification | null
}

function storages() {
  try {
    return { local: window.localStorage, session: window.sessionStorage }
  } catch {
    // Storage can be blocked (private mode); the session lasts until reload
    return null
  }
}

// Remove tokens an earlier version stored
function removeLegacyTokens() {
  const store = storages()
  if (!store) return
  try {
    for (const area of [store.local, store.session]) {
      for (const key of LEGACY_TOKEN_KEYS) area.removeItem(key)
    }
  } catch {
    // Blocked storage has nothing to clean
  }
}

// A remembered hint lives in localStorage; otherwise in sessionStorage, which
// the browser clears when the tab or window closes
function loadSession() {
  removeLegacyTokens()
  const store = storages()
  const remember = store?.local.getItem(SESSION_STORAGE_KEY) != null
  const authenticated =
    remember || store?.session.getItem(SESSION_STORAGE_KEY) != null
  return { authenticated, remember }
}

function saveSession(authenticated: boolean, remember: boolean) {
  const store = storages()
  if (!store) return
  try {
    for (const area of [store.local, store.session]) {
      area.removeItem(SESSION_STORAGE_KEY)
    }
    if (!authenticated) return
    const area = remember ? store.local : store.session
    area.setItem(SESSION_STORAGE_KEY, '1')
  } catch {
    // Quota or blocked storage; the session still works until reload
  }
}

const initialState: AuthState = {
  ...loadSession(),
  preAuthToken: null,
  verification: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // After /auth/login: the password was right and a code is pending
    setPreAuth(
      state,
      action: PayloadAction<{ token: string; remember: boolean }>,
    ) {
      state.preAuthToken = action.payload.token
      state.remember = action.payload.remember
      state.authenticated = false
      saveSession(false, false)
    },
    // After OTP validation: the server has set the session cookies
    startSession(state) {
      state.authenticated = true
      state.preAuthToken = null
      saveSession(true, state.remember)
    },
    setVerification(state, action: PayloadAction<PendingVerification | null>) {
      state.verification = action.payload
    },
    setPasswordReset(
      state,
      action: PayloadAction<{ uuid: string; token?: string }>,
    ) {
      if (!state.verification) return
      state.verification.resetUuid = action.payload.uuid
      state.verification.resetToken = action.payload.token
    },
    // Forgot password: keep the typed code for the reset call
    setResetCode(state, action: PayloadAction<string>) {
      if (state.verification) state.verification.resetCode = action.payload
    },
    // After a new code is sent
    restartVerification(state, action: PayloadAction<number>) {
      if (state.verification) {
        state.verification.expiresAt =
          action.payload + state.verification.expiresIn
      }
    },
    logout(state) {
      state.authenticated = false
      state.preAuthToken = null
      state.remember = false
      state.verification = null
      saveSession(false, false)
    },
  },
  selectors: {
    selectPreAuthToken: (state) => state.preAuthToken,
    selectRemember: (state) => state.remember,
    selectIsAuthenticated: (state) => state.authenticated,
    selectVerification: (state) => state.verification,
  },
})

export const {
  setPreAuth,
  startSession,
  setVerification,
  setPasswordReset,
  setResetCode,
  restartVerification,
  logout,
} = authSlice.actions
export const {
  selectPreAuthToken,
  selectRemember,
  selectIsAuthenticated,
  selectVerification,
} = authSlice.selectors
export default authSlice.reducer
