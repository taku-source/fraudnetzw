import Sidebar from './Sidebar'

export default function Layout({ title, subtitle, actions, children }) {
  return (
    <div className="flex h-screen bg-base-bg">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-base-border px-8 py-5">
          <div>
            <h1 className="font-display text-xl font-semibold text-text-primary">{title}</h1>
            {subtitle && <p className="mt-0.5 text-sm text-text-secondary">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
        <main className="flex-1 overflow-y-auto px-8 py-6">{children}</main>
      </div>
    </div>
  )
}
