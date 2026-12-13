import { useEffect, useState } from 'react'
import { CreditCard, Mail, Wrench } from 'lucide-react'
import { fieldClass, labelClass, primaryButton } from '../components/orders/styles'
import Panel from '../components/ui/Panel'
import { useListAppConfigsQuery, useUpdateAppConfigMutation } from '../services/businessSettingsApi'
import type { AppConfig, AppConfigChanges } from '../services/businessSettingsApi'
import { describeError } from '../utils/apiReasons'
import { tr } from '../utils/settings'

const TOAST_MS = 5000

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
    </div>
  )
}

// One platform configuration. Secrets start blank and are only sent when something is typed in them
function AppConfigForm({ config, onToast }: { config: AppConfig; onToast: (message: string) => void }) {
  const [update, { isLoading }] = useUpdateAppConfigMutation()
  const [draft, setDraft] = useState({
    // Stored encrypted, so these start blank and are only sent when typed
    email: '',
    host: config.host,
    port: config.port === null ? '' : String(config.port),
    appEmail: config.appEmail,
    optExpiryTime: config.optExpiryTime === null ? '' : String(config.optExpiryTime),
    smsPublicKey: config.smsPublicKey,
    paymentApiUser: '',
    paymentBaseUrl: config.paymentBaseUrl,
    paymentApiKey: '',
    supportEmail: config.supportEmail,
    termsUrl: config.termsUrl,
    maintenanceMode: config.maintenanceMode,
    maintenanceMessage: config.maintenanceMessage,
    emailPassword: '',
    smsPrivateKey: '',
  })
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft({ ...draft, [key]: value })

  async function handleSave() {
    const changes: AppConfigChanges = {
      host: draft.host,
      appEmail: draft.appEmail,
      smsPublicKey: draft.smsPublicKey,
      paymentBaseUrl: draft.paymentBaseUrl,
      supportEmail: draft.supportEmail,
      termsUrl: draft.termsUrl,
      maintenanceMode: draft.maintenanceMode,
      maintenanceMessage: draft.maintenanceMessage,
      ...(draft.email ? { email: draft.email } : {}),
      ...(draft.paymentApiUser ? { paymentApiUser: draft.paymentApiUser } : {}),
      ...(draft.port ? { port: Number(draft.port) } : {}),
      ...(draft.optExpiryTime ? { optExpiryTime: Number(draft.optExpiryTime) } : {}),
      ...(draft.emailPassword ? { emailPassword: draft.emailPassword } : {}),
      ...(draft.smsPrivateKey ? { smsPrivateKey: draft.smsPrivateKey } : {}),
      ...(draft.paymentApiKey ? { paymentApiKey: draft.paymentApiKey } : {}),
    }
    try {
      await update({ id: config.id, changes }).unwrap()
      setDraft({ ...draft, email: '', paymentApiUser: '', emailPassword: '', smsPrivateKey: '', paymentApiKey: '' })
      onToast(tr('Platform settings saved'))
    } catch (caught) {
      onToast(describeError(caught, 'The settings weren’t saved.'))
    }
  }

  return (
    <>
      <Panel title={tr('Platform Mail & SMS')} subtitle={tr('The account the platform sends from. Platform admins only')} icon={Mail}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="app-email" label={tr('Mail account')}>
            <input id="app-email" autoComplete="off" placeholder={tr('Leave blank to keep it')} value={draft.email} onChange={(event) => set('email', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-password" label={tr('Mail password')}>
            <input id="app-password" type="password" autoComplete="new-password" placeholder={tr('Leave blank to keep it')} value={draft.emailPassword} onChange={(event) => set('emailPassword', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-host" label={tr('Mail server')}>
            <input id="app-host" value={draft.host} onChange={(event) => set('host', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-port" label={tr('Port')}>
            <input id="app-port" type="number" inputMode="numeric" value={draft.port} onChange={(event) => set('port', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-from" label={tr('Sender address')}>
            <input id="app-from" value={draft.appEmail} onChange={(event) => set('appEmail', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-otp" label={tr('One-time code validity (minutes)')}>
            <input id="app-otp" type="number" inputMode="numeric" value={draft.optExpiryTime} onChange={(event) => set('optExpiryTime', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-sms-public" label={tr('SMS public key')}>
            <input id="app-sms-public" value={draft.smsPublicKey} onChange={(event) => set('smsPublicKey', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-sms-private" label={tr('SMS private key')}>
            <input id="app-sms-private" type="password" autoComplete="new-password" placeholder={tr('Leave blank to keep it')} value={draft.smsPrivateKey} onChange={(event) => set('smsPrivateKey', event.target.value)} className={fieldClass} />
          </Field>
        </div>
      </Panel>

      <Panel title={tr('Payment Provider')} subtitle={tr('The account the platform collects payments with. Platform admins only')} icon={CreditCard}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="app-pay-url" label={tr('API base URL')}>
            <input id="app-pay-url" type="url" value={draft.paymentBaseUrl} onChange={(event) => set('paymentBaseUrl', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-pay-user" label={tr('API user')}>
            <input id="app-pay-user" autoComplete="off" placeholder={tr('Leave blank to keep it')} value={draft.paymentApiUser} onChange={(event) => set('paymentApiUser', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-pay-key" label={tr('API key')}>
            <input id="app-pay-key" type="password" autoComplete="new-password" placeholder={tr('Leave blank to keep it')} value={draft.paymentApiKey} onChange={(event) => set('paymentApiKey', event.target.value)} className={fieldClass} />
          </Field>
        </div>
      </Panel>

      <Panel title={tr('Public Notice & Support')} subtitle={tr('Shown to everyone on the sign-in page')} icon={Wrench}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="app-support" label={tr('Support email')}>
            <input id="app-support" type="email" value={draft.supportEmail} onChange={(event) => set('supportEmail', event.target.value)} className={fieldClass} />
          </Field>
          <Field id="app-terms" label={tr('Terms URL')}>
            <input id="app-terms" type="url" value={draft.termsUrl} onChange={(event) => set('termsUrl', event.target.value)} className={fieldClass} />
          </Field>
          <label className="flex items-center gap-2 text-xs font-semibold text-ink sm:col-span-2">
            <input type="checkbox" checked={draft.maintenanceMode} onChange={(event) => set('maintenanceMode', event.target.checked)} className="size-4 accent-brand" />
            {tr('Maintenance mode')}
          </label>
          <div className="sm:col-span-2">
            <Field id="app-maintenance" label={tr('Maintenance message')}>
              <textarea id="app-maintenance" rows={3} maxLength={5000} value={draft.maintenanceMessage} onChange={(event) => set('maintenanceMessage', event.target.value)} className={`${fieldClass} h-auto py-2`} />
            </Field>
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={() => void handleSave()} disabled={isLoading} className={primaryButton}>
            {isLoading ? 'Saving…' : 'Save'}
          </button>
        </div>
      </Panel>
    </>
  )
}

// Platform-wide settings. Reached only by a system admin (see the APP_CONFIG menu)
function AppConfigPage() {
  const { data: configs = [], isLoading, isError, error } = useListAppConfigsQuery()
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  return (
    <>
      <div>
        <h1 className="text-xl font-bold text-ink">{tr('App Config')}</h1>
        <p className="text-xs text-muted">{tr('Mail, SMS and sign-in notices for the whole platform.')}</p>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-xl bg-white ring-1 ring-line" aria-busy="true" />
      ) : isError ? (
        <p role="alert" className="rounded-xl bg-white px-4 py-14 text-center text-xs text-danger ring-1 ring-line">
          {describeError(error, 'The platform settings couldn’t be loaded.')}
        </p>
      ) : configs.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-14 text-center text-xs text-muted ring-1 ring-line">{tr('No platform configuration found.')}</p>
      ) : (
        configs.map((config) => <AppConfigForm key={config.id} config={config} onToast={setToast} />)
      )}

      {toast && (
        <p role="status" className="fixed bottom-4 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md bg-ink px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </p>
      )}
    </>
  )
}

export default AppConfigPage
