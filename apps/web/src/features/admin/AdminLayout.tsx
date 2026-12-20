import { useState, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gauge,
  GitBranch,
  MapPin,
  Menu,
  Radio,
  ScrollText,
  Settings,
  ShieldAlert,
  Sliders,
  TrainFront,
  X,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useAdminOps } from './AdminContext';
import { OpsStatusTag } from './OpsStatusTag';

interface NavSection {
  title: string;
  items: Array<{ path: string; label: string; Icon: typeof Activity }>;
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'OPERATIONS',
    items: [
      { path: '/admin', label: 'Overview', Icon: Gauge },
      { path: '/admin/journeys', label: 'Active Journeys', Icon: Activity },
      { path: '/admin/trains', label: 'Train Monitoring', Icon: TrainFront },
      { path: '/admin/risks', label: 'Connection Risks', Icon: ShieldAlert },
      { path: '/admin/alerts', label: 'Critical Alerts', Icon: AlertTriangle },
    ],
  },
  {
    title: 'INTELLIGENCE',
    items: [
      { path: '/admin/alternatives', label: 'Alternative Services', Icon: GitBranch },
      { path: '/admin/sim', label: 'Simulation Centre', Icon: Sliders },
      { path: '/admin/heatmap', label: 'Disruption Heatmap', Icon: Flame },
      { path: '/admin/stations', label: 'Stations & Transfers', Icon: MapPin },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { path: '/admin/health', label: 'Provider Health', Icon: Radio },
      { path: '/admin/analytics', label: 'Analytics', Icon: BarChart3 },
      { path: '/admin/audit', label: 'Audit Logs', Icon: ScrollText },
      { path: '/admin/settings', label: 'System Settings', Icon: Settings },
    ],
  },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { lastSyncedAt, snapshot } = useAdminOps();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const mono = { fontFamily: "'IBM Plex Mono', monospace" };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-3 text-[#d1d5db]" style={mono}>
      <div>
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#2e3338] pb-3 px-1">
          {!collapsed && (
            <div>
              <div
                className="text-lg font-bold tracking-[0.1em] text-[#f3f4f6]"
                style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
              >
                FOG MODE · OPS
              </div>
              <div className="text-[9px] uppercase tracking-wider text-[#9ca3af]">
                CONTROL ROOM
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden rounded-[2px] border border-[#2e3338] p-1 text-[#9ca3af] hover:text-white lg:block"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        </div>

        <nav className="space-y-4" aria-label="Admin navigation">
          {NAV_SECTIONS.map((sec) => (
            <div key={sec.title}>
              {!collapsed && (
                <div className="mb-1 px-2 text-[9px] font-semibold tracking-[0.16em] text-[#6b7280]">
                  {sec.title}
                </div>
              )}
              <div className="space-y-0.5">
                {sec.items.map(({ path, label, Icon }) => {
                  const active = pathname === path;
                  return (
                    <button
                      key={path}
                      type="button"
                      onClick={() => {
                        navigate(path);
                        setMobileOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors"
                      style={{
                        color: active ? '#f9fafb' : '#9ca3af',
                        background: active ? '#23272b' : 'transparent',
                        borderLeft: active ? '2px solid #f59e0b' : '2px solid transparent',
                      }}
                      title={collapsed ? label : undefined}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {!collapsed && (
        <div className="rounded-[3px] border border-[#2e3338] bg-[#16181a] p-2.5 text-[10px] text-[#9ca3af] tabular-nums">
          <div>STORE: {snapshot.storeMode.toUpperCase()}</div>
          <div>SYNC: {lastSyncedAt ?? '--:--:--'}</div>
        </div>
      )}
    </div>
  );

  return (
    <div data-db-theme="dark" className="db-dark flex min-h-screen bg-[#121416] text-[#e8e6df]">
      {/* Desktop flat sidebar */}
      <aside
        className="hidden shrink-0 border-r border-[#2e3338] bg-[#1a1d20] transition-all duration-200 lg:block"
        style={{ width: collapsed ? 58 : 232 }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/70 lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="h-full w-[240px] border-r border-[#2e3338] bg-[#1a1d20]"
          >
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-[2px] border border-[#2e3338] p-1 text-[#9ca3af]"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-[#2e3338] bg-[#1d2023] px-4 py-2"
          style={mono}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-[2px] border border-[#2e3338] p-1 text-[#d1d5db] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold tracking-wider text-[#f3f4f6]">
              RAILWAY CONTROL ROOM
            </span>
            <OpsStatusTag status="WARNING" />
            <span className="text-[10px] text-[#9ca3af]">SIMULATED</span>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            {user && <span className="hidden text-[#9ca3af] sm:inline">{user.email}</span>}
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-2.5 py-1 text-[#e5e7eb] hover:border-[#4b5563]"
            >
              Passenger Portal
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/login', { replace: true });
              }}
              className="rounded-[3px] border border-[#2e3338] bg-[#23272b] px-2.5 py-1 text-[#e5e7eb] hover:border-[#4b5563]"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-5">{children}</main>
      </div>
    </div>
  );
}
