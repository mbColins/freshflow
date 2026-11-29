import { Globe } from 'lucide-react'
import { LANGUAGES } from '../../constants/settings'
import useSettings, { settingsStore } from '../../hooks/useSettings'
import type { Language } from '../../types/settings'
import { translate } from '../../utils/settings'
import SegmentedControl from '../ui/SegmentedControl'

// Lets a visitor pick the language before signing in. It writes the same setting as
// Settings > Language & Region, so the choice carries over after sign-in.
function AuthLanguageSwitch() {
  const settings = useSettings()
  const label = translate('Language', settings.language)

  return (
    <div className="flex items-center gap-2">
      <Globe className="size-4 text-muted" aria-hidden="true" />
      <SegmentedControl<Language>
        label={label}
        options={LANGUAGES}
        value={settings.language}
        onChange={(language) => settingsStore.save({ ...settings, language })}
      />
    </div>
  )
}

export default AuthLanguageSwitch
