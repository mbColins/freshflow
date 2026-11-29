import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { LogOut, Settings } from 'lucide-react'
import { LANGUAGES, THEMES } from '../../constants/settings'
import useCurrentUser from '../../hooks/useCurrentUser'
import useSettings, { settingsStore } from '../../hooks/useSettings'
import { useLogoutMutation } from '../../services/authApi'
import type { Language, ThemeMode } from '../../types/settings'
import { translate, tr } from '../../utils/settings'
import SegmentedControl from '../ui/SegmentedControl'

// The avatar in the top bar. It opens a small panel with the quick settings
// (theme, language) and the sign-out action; everything else lives on /settings.
function ProfileMenu() {
  const me = useCurrentUser()
  const settings = useSettings()
  const t = (text: string) => translate(text, settings.language)
  const navigate = useNavigate()
  const [logout, { isLoading: signingOut }] = useLogoutMutation()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        // Back to the avatar so keyboard users keep their place
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  async function handleSignOut() {
    // Clears the local session even if the server call fails (see authApi)
    await logout().unwrap().catch(() => {})
    navigate('/login', { replace: true })
  }

  const email = me.user?.email ?? ''

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={me.name ? `Account menu for ${me.name}` : 'Account menu'}
        title={me.user ? me.user.username || email : undefined}
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white transition hover:bg-brand-dark focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {me.isLoading ? '' : me.initials}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={tr('Account')}
          className="absolute top-full right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-lg bg-white p-3 shadow-lg ring-1 ring-line"
        >
          <div className="flex items-center gap-3 border-b border-line pb-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
              {me.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{me.name || 'Signed in'}</p>
              {email && <p className="truncate text-xs text-muted">{email}</p>}
              {me.roleLabel && (
                <p className="mt-0.5 truncate text-[11px] font-semibold text-brand">{me.roleLabel}</p>
              )}
            </div>
          </div>

          <div className="space-y-3 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-ink">{t('Theme')}</span>
              <SegmentedControl<ThemeMode>
                label={t('Theme')}
                options={THEMES.map(({ value, label }) => ({ value, label: t(label) }))}
                value={settings.theme}
                onChange={(theme) => settingsStore.save({ ...settings, theme })}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-ink">{t('Language')}</span>
              <SegmentedControl<Language>
                label={t('Language')}
                options={LANGUAGES}
                value={settings.language}
                onChange={(language) => settingsStore.save({ ...settings, language })}
              />
            </div>
          </div>

          <div className="space-y-0.5 border-t border-line pt-2">
            <Link
              to="/settings"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-field focus-visible:bg-field focus-visible:outline-none"
            >
              <Settings className="size-4 text-muted" aria-hidden="true" />
              {t('Settings')}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-semibold text-danger transition hover:bg-field focus-visible:bg-field focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LogOut className="size-4" aria-hidden="true" />
              {t('Sign out')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProfileMenu
