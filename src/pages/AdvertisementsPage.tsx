import { useEffect, useMemo, useState } from 'react'
import { Copy, Mail, Megaphone, MessageCircle, Send, Share2 } from 'lucide-react'
import { fieldClass, labelClass, primaryButton, secondaryButton } from '../components/orders/styles'
import Panel from '../components/ui/Panel'
import { useListPromotionsQuery } from '../services/promotionApi'
import { tr } from '../utils/settings'

const TOAST_MS = 4000

type Draft = { headline: string; message: string; link: string; hashtags: string }

// The ad as one block of text, which is what most networks take
function adText({ headline, message, hashtags }: Draft) {
  const tags = hashtags
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`))
    .join(' ')
  return [headline.trim(), message.trim(), tags].filter(Boolean).join('\n\n')
}

// Where each network takes the ad. These open the network's own share window,
// so nothing is posted until the person confirms there
function shareTargets(draft: Draft) {
  const text = adText(draft)
  const link = draft.link.trim()
  const withLink = [text, link].filter(Boolean).join('\n\n')
  const e = encodeURIComponent
  return [
    { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, href: `https://wa.me/?text=${e(withLink)}` },
    { id: 'facebook', label: 'Facebook', icon: Share2, href: `https://www.facebook.com/sharer/sharer.php?u=${e(link)}&quote=${e(text)}`, needsLink: true },
    { id: 'x', label: 'X', icon: Share2, href: `https://twitter.com/intent/tweet?text=${e(text)}&url=${e(link)}` },
    { id: 'telegram', label: 'Telegram', icon: Send, href: `https://t.me/share/url?url=${e(link)}&text=${e(text)}`, needsLink: true },
    { id: 'linkedin', label: 'LinkedIn', icon: Share2, href: `https://www.linkedin.com/sharing/share-offsite/?url=${e(link)}`, needsLink: true },
    { id: 'email', label: 'Email', icon: Mail, href: `mailto:?subject=${e(draft.headline)}&body=${e(withLink)}` },
  ]
}

function AdvertisementsPage() {
  const promotions = useListPromotionsQuery()
  const live = useMemo(
    () => (promotions.data ?? []).filter((promotion) => promotion.status === 'ACTIVE' || promotion.status === 'SCHEDULED'),
    [promotions.data],
  )
  const [draft, setDraft] = useState<Draft>({
    headline: '',
    message: '',
    link: typeof window === 'undefined' ? '' : window.location.origin,
    hashtags: '',
  })
  const [toast, setToast] = useState<string | null>(null)
  const set = (key: keyof Draft, value: string) => setDraft((current) => ({ ...current, [key]: value }))

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [toast])

  function applyPromotion(uuid: string) {
    const promotion = live.find((entry) => entry.uuid === uuid)
    if (!promotion) return
    const code = promotion.code && !promotion.automatic ? `Use code ${promotion.code}.` : ''
    const until = promotion.endAt ? `Until ${promotion.endAt}.` : ''
    setDraft((current) => ({
      ...current,
      headline: promotion.name ?? '',
      message: [promotion.description ?? '', code, until].filter(Boolean).join(' '),
    }))
  }

  const text = adText(draft)
  const canShare = draft.headline.trim() !== '' || draft.message.trim() !== ''
  const targets = shareTargets(draft)
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  async function copy() {
    try {
      await navigator.clipboard.writeText([text, draft.link.trim()].filter(Boolean).join('\n\n'))
      setToast(tr('Ad copied'))
    } catch {
      setToast(tr('Couldn’t copy. Select the text and copy it by hand.'))
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({ title: draft.headline, text, url: draft.link.trim() || undefined })
    } catch {
      // The person closed the share sheet
    }
  }

  return (
    <>
      <div>
        <h1 className="text-xl font-bold text-ink">{tr('Advertisements')}</h1>
        <p className="text-xs text-muted">{tr('Write an ad and share it on social media.')}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={tr('Compose')} subtitle={tr('Start from a live promotion or write your own')} icon={Megaphone}>
          <div className="space-y-3">
            {live.length > 0 && (
              <div>
                <label htmlFor="ad-promo" className={labelClass}>{tr('Promotion')}</label>
                <select id="ad-promo" defaultValue="" onChange={(event) => applyPromotion(event.target.value)} className={fieldClass}>
                  <option value="">{tr('Choose a promotion')}</option>
                  {live.map((promotion) => (
                    <option key={promotion.uuid} value={promotion.uuid}>{promotion.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="ad-headline" className={labelClass}>{tr('Headline')}</label>
              <input id="ad-headline" maxLength={100} value={draft.headline} onChange={(event) => set('headline', event.target.value)} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="ad-message" className={labelClass}>{tr('Message')}</label>
              <textarea id="ad-message" rows={5} maxLength={500} value={draft.message} onChange={(event) => set('message', event.target.value)} className={`${fieldClass} h-auto py-2`} />
            </div>
            <div>
              <label htmlFor="ad-link" className={labelClass}>{tr('Link')}</label>
              <input id="ad-link" type="url" value={draft.link} onChange={(event) => set('link', event.target.value)} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="ad-tags" className={labelClass}>{tr('Hashtags')}</label>
              <input id="ad-tags" placeholder="laundry, freshclothes" value={draft.hashtags} onChange={(event) => set('hashtags', event.target.value)} className={fieldClass} />
            </div>
          </div>
        </Panel>

        <Panel title={tr('Preview & Share')} subtitle={tr('Each button opens that network with your ad ready to post')} icon={Share2}>
          <div className="rounded-lg bg-field p-4">
            {canShare ? (
              <>
                {draft.headline.trim() && <p className="text-sm font-bold text-ink">{draft.headline}</p>}
                <p className="mt-1 text-xs whitespace-pre-wrap text-ink">{[draft.message.trim(), adText({ ...draft, headline: '', message: '' })].filter(Boolean).join('\n\n')}</p>
                {draft.link.trim() && <p className="mt-2 truncate text-[11px] text-brand">{draft.link}</p>}
              </>
            ) : (
              <p className="text-center text-xs text-muted">{tr('Your ad appears here as you type.')}</p>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {canNativeShare && (
              <button type="button" disabled={!canShare} onClick={() => void nativeShare()} className={primaryButton}>
                <Share2 className="size-4" aria-hidden="true" />
                {tr('Share')}
              </button>
            )}
            {targets.map(({ id, label, icon: Icon, href, needsLink }) => {
              const blocked = !canShare || (needsLink === true && !draft.link.trim())
              return (
                <a
                  key={id}
                  href={blocked ? undefined : href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={blocked}
                  title={needsLink && !draft.link.trim() ? tr('Needs a link') : undefined}
                  className={`${secondaryButton} ${blocked ? 'pointer-events-none opacity-50' : ''}`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </a>
              )
            })}
            <button type="button" disabled={!canShare} onClick={() => void copy()} className={secondaryButton}>
              <Copy className="size-4" aria-hidden="true" />
              {tr('Copy')}
            </button>
          </div>
        </Panel>
      </div>

      {toast && (
        <p role="status" className="fixed bottom-4 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md bg-ink px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </p>
      )}
    </>
  )
}

export default AdvertisementsPage
