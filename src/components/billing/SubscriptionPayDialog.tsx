import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { fieldClass, labelClass, primaryButton, secondaryButton } from '../orders/styles'
import FormAlert from '../ui/FormAlert'
import FormField from '../ui/FormField'
import Modal from '../ui/Modal'
import { usePaySubscriptionMutation, useRefreshPaymentMutation } from '../../services/subscriptionApi'
import type { PaymentMedium, SubscriptionPayment } from '../../services/subscriptionApi'
import { formatXaf } from '../../utils/orders'
import { tr } from '../../utils/settings'

// The payer confirms on their phone, so we check the result while they do: every 5 seconds, for
// 2 minutes, then they press a button
const POLL_MS = 5000
const POLL_WINDOW_MS = 120_000

// A Cameroon mobile number: 9 digits starting with 6. A +237 or 237 prefix is fine
const PHONE = /^(?:\+?237)?6\d{8}$/

// The networks the payer can choose. Leaving it on automatic lets the provider detect it from the number
const NETWORKS: { value: '' | PaymentMedium; label: string; swatch?: string }[] = [
  { value: '', label: '' },
  { value: 'mobile money', label: 'MTN Mobile Money', swatch: 'bg-yellow-400' },
  { value: 'orange money', label: 'Orange Money', swatch: 'bg-orange-500' },
]

// A payment started here is remembered, so reloading the page doesn't lose track of it: no endpoint
// lists payments, and the server refuses a second one while one is pending
const storeKey = (subscriptionId: string) => `eazy.payment.${subscriptionId}`

type ApiError = { status?: number | string; data?: { message?: unknown; validationErrors?: unknown } }

// The server's validationErrors as { phone: 'text', medium: 'text' }. It may arrive as a map or as a
// list of { field, message }
function fieldErrors(error: ApiError): Record<string, string> {
  const raw = error.data?.validationErrors
  const result: Record<string, string> = {}
  if (Array.isArray(raw)) {
    for (const entry of raw as { field?: string; message?: string }[]) {
      if (entry?.field && entry.message) result[entry.field] = entry.message
    }
  } else if (raw && typeof raw === 'object') {
    for (const [field, message] of Object.entries(raw)) if (typeof message === 'string') result[field] = message
  }
  return result
}

// What to tell the payer. The 400 message is already translated by the server; a 403 message is a code
function describe(error: ApiError): string {
  const message = typeof error.data?.message === 'string' ? error.data.message : ''
  switch (error.status) {
    case 400:
      return message || tr('The payment couldn’t be started.')
    case 403:
      if (message.includes('only_the_tenant_owner_can_subscribe')) return tr('Only the business owner can pay for a subscription.')
      if (message.includes('tenant_suspended')) return tr('Your account is suspended. Please contact support.')
      return tr('Your account isn’t allowed to do this.')
    case 404:
      return tr('This subscription or payment was not found. The page has been refreshed.')
    case 409:
      return tr('A payment request is already in progress. Confirm it on your phone, or try again in a few minutes.')
    case 504:
      return tr('The payment service is unavailable. Please try again later.')
    default:
      return tr('The payment couldn’t be started. Check your connection and try again.')
  }
}

type Props = {
  subscriptionId: string
  planName: string
  // True when the server still lists this subscription as awaiting payment (after a payment succeeded)
  stillAwaiting: boolean
  onClose: () => void
  // The payment succeeded: the page reloads what it shows
  onPaid: () => void
  // The server no longer knows the subscription or payment: the page reloads what it shows
  onStale: () => void
}

function SubscriptionPayDialog({ subscriptionId, planName, stillAwaiting, onClose, onPaid, onStale }: Props) {
  const [pay, { isLoading: starting }] = usePaySubscriptionMutation()
  const [refresh, { isLoading: checkingNow }] = useRefreshPaymentMutation()
  const [phone, setPhone] = useState('')
  const [medium, setMedium] = useState<'' | PaymentMedium>('')
  // A payment started before a reload comes back as waiting; the first check fills in the rest
  const [payment, setPayment] = useState<SubscriptionPayment | null>(() => {
    const id = localStorage.getItem(storeKey(subscriptionId))
    return id ? { id, subscription: subscriptionId, amount: 0, status: 'PENDING', medium: '', providerMessage: '', createdAt: '' } : null
  })
  const [error, setError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [timedOut, setTimedOut] = useState(false)
  // Bumped to start another 2-minute stretch of automatic checks
  const [round, setRound] = useState(0)
  const checking = useRef(false)

  const waiting = payment?.status === 'PENDING'
  const paymentId = payment?.id

  async function check(id: string) {
    // One request at a time
    if (checking.current) return
    checking.current = true
    try {
      const next = await refresh(id).unwrap()
      setPayment(next)
      setError(null)
      if (next.status !== 'PENDING') localStorage.removeItem(storeKey(subscriptionId))
      if (next.status === 'SUCCESSFUL') onPaid()
    } catch (caught) {
      const failure = caught as ApiError
      if (failure.status === 404) {
        // The payment is gone: start over
        localStorage.removeItem(storeKey(subscriptionId))
        setPayment(null)
        setError(describe(failure))
        onStale()
      } else {
        // A hiccup while waiting is not a failed payment: keep waiting and try again
        setError(tr('Couldn’t check the payment just now. We’ll try again.'))
      }
    } finally {
      checking.current = false
    }
  }

  useEffect(() => {
    if (!waiting || !paymentId) return
    // Once straight away (a resumed payment may already be settled), then while it waits
    const first = window.setTimeout(() => void check(paymentId), 300)
    const timer = window.setInterval(() => void check(paymentId), POLL_MS)
    const stop = window.setTimeout(() => {
      window.clearInterval(timer)
      setTimedOut(true)
    }, POLL_WINDOW_MS)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
      window.clearTimeout(stop)
    }
    // check only uses stable mutation triggers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, paymentId, round])

  function checkAgain() {
    if (!paymentId) return
    setTimedOut(false)
    // Another stretch of automatic checks, starting with one now
    setRound((current) => current + 1)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const digits = phone.replace(/[\s-]/g, '')
    if (!PHONE.test(digits)) {
      setErrors({ phone: 'Enter a Cameroon mobile number: 9 digits starting with 6, for example 653381110.' })
      setError(null)
      return
    }
    setErrors({})
    setError(null)
    try {
      const started = await pay({ id: subscriptionId, phone: digits, ...(medium ? { medium } : {}) }).unwrap()
      if (started.status === 'PENDING') localStorage.setItem(storeKey(subscriptionId), started.id)
      setTimedOut(false)
      setPayment(started)
    } catch (caught) {
      const failure = caught as ApiError
      const saved = localStorage.getItem(storeKey(subscriptionId))
      if (failure.status === 409 && saved) {
        // A request is already running (started before a reload): follow it
        setTimedOut(false)
        setPayment({ id: saved, subscription: subscriptionId, amount: 0, status: 'PENDING', medium: '', providerMessage: '', createdAt: '' })
        return
      }
      if (failure.status === 404) {
        localStorage.removeItem(storeKey(subscriptionId))
        onStale()
      }
      const fields = failure.status === 400 ? fieldErrors(failure) : {}
      if (Object.keys(fields).length > 0) setErrors(fields)
      else setError(describe(failure))
    }
  }

  const done = payment?.status === 'SUCCESSFUL'
  const unpaid = payment?.status === 'FAILED' || payment?.status === 'EXPIRED'

  return (
    <Modal
      open
      onClose={onClose}
      variant="sm"
      title={tr('Pay with mobile money')}
      subtitle={planName}
      footer={
        <div className="flex justify-end gap-2">
          {done ? (
            <button type="button" onClick={onClose} className={primaryButton}>{tr('Done')}</button>
          ) : (
            <>
              <button type="button" onClick={onClose} className={secondaryButton}>{tr(waiting ? 'Close' : 'Cancel')}</button>
              {waiting && timedOut && (
                <button type="button" onClick={checkAgain} disabled={checkingNow} className={primaryButton}>
                  {checkingNow ? tr('Checking…') : tr('I have confirmed, check again')}
                </button>
              )}
              {!waiting && (
                <button type="submit" form="pay-form" disabled={starting} className={primaryButton}>
                  {starting ? tr('Sending…') : tr(unpaid ? 'Try again' : 'Send payment request')}
                </button>
              )}
            </>
          )}
        </div>
      }
    >
      {done ? (
        stillAwaiting ? (
          // Paid, yet the server still lists it as unpaid: never offer to pay twice
          <FormAlert>{tr('Your payment was received, but the subscription isn’t active yet. Please contact support. Do not pay again.')}</FormAlert>
        ) : (
          <FormAlert tone="success">{tr('Payment received. Your subscription is active.')}</FormAlert>
        )
      ) : waiting ? (
        <div className="space-y-3" aria-live="polite">
          <p className="text-sm font-semibold text-ink">{tr('Confirm the payment on your phone')}</p>
          <p className="text-xs text-muted">
            {payment.providerMessage || tr('A payment request was sent to your phone.')}
            {payment.amount > 0 && (
              <>
                {' '}
                {tr('Amount')}: <strong className="text-ink">{formatXaf(payment.amount)}</strong>.
              </>
            )}
          </p>
          {timedOut ? (
            <p className="text-xs text-muted" role="status">
              {tr('Still waiting for your confirmation. After you confirm on your phone, check again.')}
            </p>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted" role="status">
              <span className="size-2 animate-pulse rounded-full bg-brand" aria-hidden="true" />
              {tr('Waiting for your confirmation…')}
            </p>
          )}
          {error && <FormAlert>{error}</FormAlert>}
        </div>
      ) : (
        <form id="pay-form" onSubmit={(event) => void handleSubmit(event)} className="space-y-3" noValidate>
          {unpaid && (
            <FormAlert>
              {tr(payment?.status === 'EXPIRED' ? 'The payment request timed out without being paid.' : 'The payment did not go through.')}
            </FormAlert>
          )}
          {error && <FormAlert>{error}</FormAlert>}
          <FormField label="Mobile money number" htmlFor="pay-phone" hint="9 digits starting with 6, for example 653381110" error={errors.phone}>
            <input
              id="pay-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={phone}
              aria-invalid={errors.phone ? true : undefined}
              aria-describedby={errors.phone ? 'pay-phone-error' : undefined}
              onChange={(event) => setPhone(event.target.value)}
              className={fieldClass}
            />
          </FormField>
          <fieldset>
            <legend className={labelClass}>{tr('Network')}</legend>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={tr('Network')} aria-describedby={errors.medium ? 'pay-medium-error' : undefined}>
              {NETWORKS.map(({ value, label, swatch }) => (
                <label
                  key={value || 'auto'}
                  className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md bg-white px-2 py-2.5 text-center text-xs font-semibold text-ink ring-1 ring-line has-checked:bg-brand/5 has-checked:ring-2 has-checked:ring-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand"
                >
                  <input type="radio" name="pay-medium" value={value} checked={medium === value} onChange={() => setMedium(value)} className="sr-only" />
                  {swatch && <span className={`size-3 rounded-full ${swatch}`} aria-hidden="true" />}
                  {label ? label : tr('Detect from the number')}
                </label>
              ))}
            </div>
            {errors.medium && (
              <p id="pay-medium-error" className="mt-1 text-[11px] font-semibold text-danger">
                {errors.medium}
              </p>
            )}
          </fieldset>
        </form>
      )}
    </Modal>
  )
}

export default SubscriptionPayDialog
