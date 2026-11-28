import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  FetchBaseQueryMeta,
} from '@reduxjs/toolkit/query'
import { logout } from '../store/slices/authSlice'

type StateWithAuth = {
  auth: {
    preAuthToken: string | null
  }
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_URL,
  // The session tokens are HttpOnly cookies the browser attaches itself
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    // Only the short-lived PRE_AUTH token (OTP step, kept in memory) is sent as
    // a header. A request may bring its own token (e.g. the set-password call)
    const token = (getState() as StateWithAuth).auth.preAuthToken
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    return headers
  },
})

// Login, OTP and password-reset calls answer 401 for bad input, not for an
// expired session, so they never trigger a refresh or a logout
function isAuthFlowRequest(args: string | FetchArgs) {
  const url = typeof args === 'string' ? args : args.url
  return url.startsWith('/auth/') || url.startsWith('/otp/')
}

// Shared so that parallel 401s wait for a single refresh call
let refreshing: Promise<boolean> | null = null

async function refreshSession(
  api: Parameters<BaseQueryFn>[1],
  extraOptions: object,
) {
  // The refresh token is an HttpOnly cookie, so the call has no body. The new
  // tokens come back as cookies; any copy in the response is ignored
  const result = await rawBaseQuery(
    { url: '/auth/refresh', method: 'POST' },
    api,
    extraOptions,
  )
  return !result.error
}

// On a 401 from the app's own data, refresh the access token once and retry;
// if that fails, the session is over
const baseQuery: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError,
  object,
  FetchBaseQueryMeta
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions)
  if (result.error?.status !== 401 || isAuthFlowRequest(args)) return result

  const { preAuthToken } = (api.getState() as StateWithAuth).auth
  if (!preAuthToken) {
    refreshing ??= refreshSession(api, extraOptions).finally(() => {
      refreshing = null
    })
    if (await refreshing) {
      result = await rawBaseQuery(args, api, extraOptions)
      if (result.error?.status !== 401) return result
    }
  }
  api.dispatch(logout())
  // Don't leave the previous user's data cached for whoever signs in next
  api.dispatch(resetApiCache())
  return result
}

// Single API slice for the whole app. Each feature adds its endpoints from its
// own file with api.injectEndpoints (see services/authApi.ts).
export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: [
    'AccountRequest',
    'Branch',
    'Customer',
    'Dashboard',
    'DeliveryZone',
    'DemoRequest',
    'Driver',
    'Inventory',
    'Logistics',
    'Machine',
    'MessageTemplate',
    'Notification',
    'Order',
    'Payment',
    'PlatformPlan',
    'Pricing',
    'Promotion',
    'Role',
    'Service',
    'Staff',
    'Subscription',
    'TenantConfig',
    'Domain',
    'AppConfig',
    'Audit',
    'Operations',
    'Tenant',
    'User',
  ],
  endpoints: () => ({}),
})

// Module-level so baseQuery (whose `api` parameter shadows this slice) can use it
function resetApiCache() {
  return api.util.resetApiState()
}
