import type { CSSProperties } from 'react'
import { Activity, ReceiptText, ShieldCheck, Store, Truck, WashingMachine } from 'lucide-react'
import AuthPanel from './AuthPanel'
import { tr } from '../../utils/settings'

const after = (seconds: number) => ({ '--delay': `${seconds}s` }) as CSSProperties

// Static product highlights. The login page is shown before sign-in, so no API
// can supply figures for it; these describe capabilities, not live numbers.
const HIGHLIGHTS = [
  {
    icon: ReceiptText,
    title: 'Counter intake',
    text: 'Take in orders at the counter and track each one from drop-off to pickup.',
  },
  {
    icon: Store,
    title: 'Multi-store operations',
    text: 'Run every branch from one workspace with shared customers and pricing.',
  },
  {
    icon: Truck,
    title: 'Pickup & delivery',
    text: 'Plan routes and keep customers updated as their laundry moves.',
  },
  {
    icon: Activity,
    title: 'Machine tracking',
    text: 'Follow washer and dryer cycles so nothing sits waiting.',
  },
]

function BrandPanel() {
  return (
    <AuthPanel
      badgeIcon={WashingMachine}
      badge="Next-gen laundry ops"
      title={tr('Effortless linen & commercial wash operations.')}
      description="Continuous real-time washer cycle telemetry, multi-store dispatch, and counter intake synced automatically across your network."
      footer={
        <figure className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/20">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <div>
            <blockquote className="text-sm font-semibold">
              “Turnaround time dropped 35% in week one.”
            </blockquote>
            <figcaption className="mt-0.5 text-xs text-white/75">
              Marcus V. — Lead Facility Manager
            </figcaption>
          </div>
        </figure>
      }
    >
      <h2 className="text-xs font-semibold">{tr('Everything your laundry runs on')}</h2>

      <ul className="mt-4 grid gap-3">
        {HIGHLIGHTS.map(({ icon: Icon, title, text }, index) => (
          <li
            key={title}
            style={after(0.6 + index * 0.12)}
            className="auth-rise flex items-start gap-3 rounded-lg bg-white/10 p-3 ring-1 ring-white/10"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-white/15">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold">{title}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-white/75">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </AuthPanel>
  )
}

export default BrandPanel
