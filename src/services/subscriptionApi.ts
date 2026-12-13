import type { ApiResponse } from '../types/api'
import { api } from './api'

// PENDING_PAYMENT: chosen by the owner, not paid yet. It has no dates and grants nothing until it is paid
export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PAST_DUE' | 'CANCELLED' | 'PENDING_PAYMENT'

// One attempt to pay a subscription by mobile money
export type PaymentState = 'PENDING' | 'SUCCESSFUL' | 'FAILED' | 'EXPIRED'
export type SubscriptionPayment = {
  id: string
  subscription: string
  // In XAF, for one period of the plan
  amount: number
  status: PaymentState
  medium: string
  providerMessage: string
  createdAt: string
}
// Leave the medium out to let the provider detect it from the number
export type PaymentMedium = 'mobile money' | 'orange money'

type RawPayment = {
  uuid?: string
  subscription?: string | null
  amount?: number | string | null
  status?: string | null
  medium?: string | null
  providerMessage?: string | null
  createdAt?: string | null
}

const toPayment = (response: ApiResponse<RawPayment>): SubscriptionPayment => ({
  id: response.content?.uuid ?? '',
  subscription: response.content?.subscription ?? '',
  amount: Number(response.content?.amount) || 0,
  status: (response.content?.status ?? 'PENDING') as PaymentState,
  medium: response.content?.medium ?? '',
  providerMessage: response.content?.providerMessage ?? '',
  createdAt: response.content?.createdAt ?? '',
})

// A tenant has one subscription per period and keeps the history
export type Subscription = {
  id: string
  // The tenant's name and the plan's code
  tenant: string
  plan: string
  status: SubscriptionStatus
  startsAt: string
  endsAt: string
  trialEndsAt: string
  createdBy: string
  createdAt: string
}

type RawSubscription = {
  uuid?: string
  tenant?: string | null
  plan?: string | null
  status?: string | null
  subscriptionStartDate?: string | null
  subscriptionEndDate?: string | null
  trialEndsAt?: string | null
  createdBy?: string | null
  createdAt?: string | null
}

export type SubscriptionPage = { items: Subscription[]; total: number }

const toSubscription = (raw: RawSubscription): Subscription[] =>
  raw?.uuid
    ? [
        {
          id: raw.uuid,
          tenant: raw.tenant ?? '',
          plan: raw.plan ?? '',
          status: (raw.status ?? 'EXPIRED') as SubscriptionStatus,
          startsAt: raw.subscriptionStartDate ?? '',
          endsAt: raw.subscriptionEndDate ?? '',
          trialEndsAt: raw.trialEndsAt ?? '',
          createdBy: raw.createdBy ?? '',
          createdAt: raw.createdAt ?? '',
        },
      ]
    : []

const LIST = { type: 'Subscription' as const, id: 'LIST' }
// GET /subscriptions/current: what runs, what is next and what waits for payment
const CURRENT = { type: 'Subscription' as const, id: 'CURRENT' }

// The signed-in business's own subscription state. 403 user_has_no_tenant for a platform admin
export type CurrentSubscription = {
  // The running subscription; empty when none runs
  id: string
  plan: string
  planName: string
  // TRIAL, ACTIVE, EXPIRED, or empty when the business never subscribed
  status: string
  endDate: string
  // Bought while this one runs; starts the day it ends
  scheduledNext: { id: string; plan: string; startDate: string } | null
  // Chosen but unpaid: pay it with paySubscription
  awaitingPayment: { id: string; plan: string } | null
}

type RawCurrent = {
  uuid?: string | null
  plan?: string | null
  planName?: string | null
  status?: string | null
  endDate?: string | null
  scheduledNext?: { uuid?: string; plan?: string; startDate?: string } | null
  awaitingPayment?: { uuid?: string; plan?: string } | null
}

export const subscriptionApi = api.injectEndpoints({
  endpoints: (build) => ({
    getCurrentSubscription: build.query<CurrentSubscription, void>({
      query: () => '/subscriptions/current',
      transformResponse: (response: ApiResponse<RawCurrent | null>) => {
        const raw = response.content ?? {}
        return {
          id: raw.uuid ?? '',
          plan: raw.plan ?? '',
          planName: raw.planName ?? '',
          status: raw.status ?? '',
          endDate: raw.endDate ?? '',
          scheduledNext: raw.scheduledNext?.uuid
            ? { id: raw.scheduledNext.uuid, plan: raw.scheduledNext.plan ?? '', startDate: raw.scheduledNext.startDate ?? '' }
            : null,
          awaitingPayment: raw.awaitingPayment?.uuid ? { id: raw.awaitingPayment.uuid, plan: raw.awaitingPayment.plan ?? '' } : null,
        }
      },
      providesTags: [CURRENT],
    }),
    // Newest first. A platform admin sees every tenant's, anyone else their own
    // tenant's history
    listSubscriptions: build.query<SubscriptionPage, { page?: number; size?: number } | void>({
      query: (params) => ({ url: '/subscriptions', params: params ?? undefined }),
      transformResponse: (response: ApiResponse<{ data?: RawSubscription[]; totalElements?: number }>) => {
        const items = (response.content?.data ?? []).flatMap(toSubscription)
        return { items, total: response.content?.totalElements ?? items.length }
      },
      providesTags: [LIST],
    }),
    // Tenant owner only (the body's `tenant` is ignored for them). The outcome
    // depends on what runs: a first subscription starts a trial, a renewal is
    // active at once, and while one is running the new one is scheduled to
    // start when it ends. 409 while another is already scheduled; 400
    // subscription_plan_inactive
    // Says what happened: a later choice by an owner comes back PENDING_PAYMENT, to be paid with paySubscription
    subscribe: build.mutation<{ message: string; id: string; status: SubscriptionStatus }, { plan: string }>({
      query: (body) => ({ url: '/subscriptions', method: 'POST', body }),
      transformResponse: (response: ApiResponse<{ uuid?: string; status?: string } | null>) => ({
        message: response.message,
        id: response.content?.uuid ?? '',
        status: (response.content?.status ?? 'ACTIVE') as SubscriptionStatus,
      }),
      invalidatesTags: [LIST, CURRENT, { type: 'User', id: 'ME' }, { type: 'Tenant', id: 'LIST' }],
    }),
    // Owner (or platform admin). Sends a payment request to the payer's phone, who confirms it there.
    // 409 when nothing awaits payment, a top-up is under review or a payment is already pending;
    // 400 invalid.phone.number / payment_not_configured / payment_provider_rejected /
    // payment_amount_too_low / subscription_plan_has_no_price; 504 provider unreachable
    paySubscription: build.mutation<SubscriptionPayment, { id: string; phone: string; medium?: PaymentMedium }>({
      query: ({ id, ...body }) => ({ url: `/subscriptions/${encodeURIComponent(id)}/pay`, method: 'POST', body }),
      transformResponse: toPayment,
    }),
    // Reads the payment's state from the provider now. Call it while the payer confirms; once it is
    // SUCCESSFUL the subscription is active, so the subscription lists are refreshed
    refreshPayment: build.mutation<SubscriptionPayment, string>({
      query: (paymentId) => ({ url: `/subscriptions/payments/${encodeURIComponent(paymentId)}/refresh`, method: 'POST' }),
      transformResponse: toPayment,
      invalidatesTags: (result) =>
        result?.status === 'SUCCESSFUL' ? [LIST, CURRENT, { type: 'User', id: 'ME' }, { type: 'Tenant', id: 'LIST' }] : [],
    }),
    // Platform admin only: set a status directly
    setSubscriptionStatus: build.mutation<void, { id: string; status: SubscriptionStatus }>({
      query: ({ id, status }) => ({
        url: `/subscriptions/${encodeURIComponent(id)}/${encodeURIComponent(status)}`,
        method: 'PATCH',
      }),
      transformResponse: () => undefined,
      invalidatesTags: [LIST, { type: 'Tenant', id: 'LIST' }],
    }),
  }),
})

export const {
  useGetCurrentSubscriptionQuery,
  useListSubscriptionsQuery,
  useSubscribeMutation,
  usePaySubscriptionMutation,
  useRefreshPaymentMutation,
  useSetSubscriptionStatusMutation,
} = subscriptionApi
