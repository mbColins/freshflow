import type { ReactNode } from 'react'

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
      <section className="flex flex-col items-center justify-center px-6 py-8 sm:px-10">
        <div className="w-full max-w-md">{children}</div>
      </section>
    </main>
  )
}

export default AuthShell
