import type { ReactNode } from 'react'
import AuthLanguageSwitch from './AuthLanguageSwitch'

type AuthShellProps = {
  panel: ReactNode
  children: ReactNode
}

// The auth card fills the whole screen. The form column keeps its content at a
// readable width and centered, so wide screens don't stretch the inputs.
function AuthShell({ panel, children }: AuthShellProps) {
  return (
    <main className="grid min-h-svh bg-white antialiased lg:grid-cols-[5fr_7fr]">
      {panel}
      <section className="relative flex flex-col items-center justify-center px-6 py-8 sm:px-10">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-8">
          <AuthLanguageSwitch />
        </div>
        <div className="w-full max-w-md">{children}</div>
      </section>
    </main>
  )
}

export default AuthShell
