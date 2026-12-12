import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import type { LucideIcon } from 'lucide-react'
import {
  Bell,
  Building2,
  CalendarClock,
  ChartColumn,
  ChevronDown,
  ClipboardList,
  Cpu,
  CreditCard,
  Gem,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shirt,
  SlidersHorizontal,
  Store,
  Tag,
  Truck,
  UserCog,
  UserPlus,
  Users,
  WashingMachine,
} from 'lucide-react'
import useCurrentUser from '../../hooks/useCurrentUser'
import useSettings from '../../hooks/useSettings'
import { useLogoutMutation } from '../../services/authApi'
import { useGetUnreadCountQuery } from '../../services/inAppNotificationApi'
import { translate, tr } from '../../utils/settings'

type NavItem = {
  label: string
  // The permission menu that opens it (see GET /permissions/catalog)
  menu: string
  icon: LucideIcon
  badge?: string
  to?: string
  // Sub-pages; the item's own `to` is the section's base path
  children?: { label: string; to: string }[]
}

const itemClass =
  'flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-xs font-semibold text-muted transition hover:bg-field hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none'

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Operations',
    items: [
      { label: 'Dashboard', menu: 'DASHBOARD', icon: LayoutDashboard, to: '/' },
      { label: 'Orders', menu: 'ORDERS', icon: ClipboardList, badge: '86', to: '/orders' },
      { label: 'Customers', menu: 'CUSTOMERS', icon: Users, to: '/customers' },
      { label: 'Services', menu: 'SERVICES', icon: Shirt, to: '/services' },
      { label: 'Laundry Operations', menu: 'OPERATIONS', icon: WashingMachine, to: '/operations' },
      {
        label: 'Pickup & Delivery',
        menu: 'LOGISTICS',
        icon: Truck,
        to: '/pickup-delivery',
        children: [
          { label: 'Dispatch', to: '/pickup-delivery' },
          { label: 'Drivers', to: '/pickup-delivery/drivers' },
          { label: 'Delivery Zones', to: '/pickup-delivery/zones' },
        ],
      },
      { label: 'Payments', menu: 'PAYMENTS', icon: CreditCard, to: '/payments' },
      { label: 'Inventory', menu: 'INVENTORY', icon: Package, badge: '2', to: '/inventory' },
      {
        label: 'Staff',
        menu: 'STAFF',
        icon: UserCog,
        to: '/staff',
        children: [
          { label: 'Staff Directory', to: '/staff' },
          { label: 'Roles', to: '/staff/roles' },
        ],
      },
      { label: 'Reports', menu: 'REPORTS', icon: ChartColumn, to: '/reports' },
      { label: 'Notifications', menu: 'NOTIFICATIONS', icon: Bell, to: '/notifications' },
    ],
  },
  {
    title: 'Management',
    items: [
      { label: 'Branches', menu: 'BRANCHES', icon: Store, to: '/branches' },
      { label: 'Machines', menu: 'MACHINES', icon: Cpu, to: '/machines' },
      {
        label: 'Pricing',
        menu: 'PRICING',
        icon: Tag,
        to: '/pricing',
        children: [
          { label: 'Price List', to: '/pricing' },
          { label: 'Subscription Plans', to: '/pricing/subscriptions' },
        ],
      },
      {
        label: 'Promotions',
        menu: 'PROMOTIONS',
        icon: Megaphone,
        to: '/promotions',
        children: [
          { label: 'Campaigns', to: '/promotions' },
          { label: 'Advertisements', to: '/promotions/advertisements' },
        ],
      },
      { label: 'Subscription', menu: 'SETTINGS', icon: Gem, to: '/billing' },
      { label: 'Audit Log', menu: 'SETTINGS', icon: History, to: '/audit' },
      // System admin only (APP_CONFIG is a platform menu)
      { label: 'App Config', menu: 'APP_CONFIG', icon: SlidersHorizontal, to: '/app-config' },
      {
        label: 'Settings',
        menu: 'SETTINGS',
        icon: Settings,
        to: '/settings',
        children: [
          { label: 'My Preferences', to: '/settings' },
          { label: 'Business', to: '/settings/business' },
        ],
      },
    ],
  },
  {
    title: 'Platform',
    items: [
      { label: 'Tenants', menu: 'TENANTS', icon: Building2, to: '/tenants' },
      { label: 'Subscription Plans', menu: 'PLATFORM_PLANS', icon: Layers, to: '/platform/plans' },
      { label: 'Account Requests', menu: 'ACCOUNT_REQUESTS', icon: UserPlus, to: '/platform/account-requests' },
      { label: 'Demo Requests', menu: 'DEMO_REQUESTS', icon: CalendarClock, to: '/platform/demo-requests' },
    ],
  },
]

type SidebarProps = {
  collapsed: boolean
  onToggleCollapsed: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

function Sidebar({
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { language, showNavBadges } = useSettings()
  // Same count as the bell, kept live by its notification stream
  const { data: unread = 0 } = useGetUnreadCountQuery()
  const t = (text: string) => translate(text, language)
  const navigate = useNavigate()
  const me = useCurrentUser()
  const { pathname } = useLocation()
  // Sections the user opened or closed by hand; otherwise a section is open while you're in it
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [logout, { isLoading: signingOut }] = useLogoutMutation()

  async function handleSignOut() {
    // Clears the local session even if the server call fails (see authApi)
    await logout().unwrap().catch(() => {})
    navigate('/login', { replace: true })
  }
  // Labels stay visible in the mobile drawer; only the desktop rail collapses
  const labelClass = collapsed ? 'lg:hidden' : ''

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 shrink-0 flex-col border-r border-line bg-white transition-transform lg:sticky lg:top-0 lg:h-svh lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-16' : 'lg:w-60'}`}
      >
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand text-white">
            <WashingMachine className="size-4" aria-hidden="true" />
          </span>
          <div className={`min-w-0 ${labelClass}`}>
            <p className="text-sm leading-tight font-bold text-ink">
              FreshFlow
            </p>
            <p className="truncate text-[9px] font-semibold tracking-wider text-muted uppercase">
              {me.workplace}
            </p>
          </div>
        </div>

        <nav
          aria-label={tr('Main')}
          className="flex-1 space-y-4 overflow-y-auto px-2 py-3"
        >
          {NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter(({ menu }) => me.canOpen(menu)) }))
            .filter((group) => group.items.length > 0)
            .map((group) => (
            <div key={group.title}>
              <p
                className={`px-2 pb-1.5 text-[9px] font-bold tracking-wider text-muted uppercase ${labelClass}`}
              >
                {t(group.title)}
              </p>
              <ul className="space-y-0.5">
                {group.items.map(({ label, icon: Icon, badge: fixedBadge, to, children }) => {
                  const badge = to === '/notifications' ? (unread > 0 ? String(unread) : undefined) : fixedBadge
                  const content = (
                    <>
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className={`flex-1 truncate ${labelClass}`}>
                        {t(label)}
                      </span>
                      {badge && showNavBadges && (
                        <span
                          className={`rounded-full bg-brand/10 px-1.5 text-[10px] font-bold text-brand in-aria-[current=page]:bg-white/20 in-aria-[current=page]:text-white ${labelClass}`}
                        >
                          {badge}
                        </span>
                      )}
                    </>
                  )
                  if (children && to) {
                    const inSection = pathname === to || pathname.startsWith(`${to}/`)
                    const open = expanded[label] ?? inSection
                    const subId = `nav-${to.slice(1)}`
                    return (
                      <li key={label}>
                        <div className="relative">
                          {/* The collapsed rail has no room for sub-items, so the icon links to the section */}
                          <Link
                            to={to}
                            onClick={() => {
                              setExpanded({ ...expanded, [label]: true })
                              onCloseMobile()
                            }}
                            title={collapsed ? t(label) : undefined}
                            className={`${itemClass} pr-8 ${inSection ? 'text-ink' : ''} ${collapsed && inSection ? 'lg:bg-brand lg:text-white lg:hover:bg-brand' : ''}`}
                          >
                            {content}
                          </Link>
                          <button
                            type="button"
                            onClick={() => setExpanded({ ...expanded, [label]: !open })}
                            aria-expanded={open}
                            aria-controls={subId}
                            aria-label={`${t(label)}: ${open ? 'collapse' : 'expand'}`}
                            className={`absolute top-1/2 right-1 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted transition hover:bg-white hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none ${labelClass}`}
                          >
                            <ChevronDown className={`size-3.5 transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden="true" />
                          </button>
                        </div>
                        {open && (
                          <ul id={subId} className={`mt-0.5 ml-4 space-y-0.5 border-l border-line pl-2 ${labelClass}`}>
                            {children.map((child) => (
                              <li key={child.to}>
                                <NavLink
                                  to={child.to}
                                  end
                                  onClick={onCloseMobile}
                                  className={`${itemClass} h-7 font-medium aria-[current=page]:bg-brand aria-[current=page]:font-semibold aria-[current=page]:text-white aria-[current=page]:hover:bg-brand`}
                                >
                                  <span className="truncate">{t(child.label)}</span>
                                </NavLink>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    )
                  }
                  return (
                    <li key={label}>
                      {to ? (
                        <NavLink
                          to={to}
                          end={to === '/'}
                          onClick={onCloseMobile}
                          title={collapsed ? t(label) : undefined}
                          className={`${itemClass} aria-[current=page]:bg-brand aria-[current=page]:text-white aria-[current=page]:hover:bg-brand`}
                        >
                          {content}
                        </NavLink>
                      ) : (
                        // Pages that don't exist yet
                        <button
                          type="button"
                          title={collapsed ? t(label) : undefined}
                          className={itemClass}
                        >
                          {content}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-line p-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span
              title={collapsed ? me.name : undefined}
              className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${me.isLoading ? 'animate-pulse bg-line' : 'bg-brand'}`}
            >
              {me.initials}
            </span>
            <div className={`min-w-0 flex-1 ${labelClass}`}>
              {me.isLoading ? (
                <>
                  <span className="sr-only" role="status">Loading your account…</span>
                  <span className="block h-3 w-24 animate-pulse rounded bg-field" />
                  <span className="mt-1 block h-2.5 w-16 animate-pulse rounded bg-field" />
                </>
              ) : (
                <>
                  <p className="truncate text-xs font-bold text-ink">
                    {me.name || (me.isError ? 'Unknown user' : '')}
                  </p>
                  <p className="truncate text-[10px] text-muted">
                    {me.isError ? 'Couldn’t load your profile' : me.roleLabel}
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              aria-label={t('Sign out')}
              title={t('Sign out')}
              className={`flex size-7 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-field hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50 ${labelClass}`}
            >
              <LogOut className="size-4" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            className="mt-1 hidden h-8 w-full items-center justify-center gap-2 rounded-md text-[11px] font-semibold text-muted transition hover:bg-field hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="size-4" aria-hidden="true" />
            )}
            <span className={collapsed ? 'sr-only' : ''}>
              {t(collapsed ? 'Expand Sidebar' : 'Collapse Sidebar')}
            </span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
