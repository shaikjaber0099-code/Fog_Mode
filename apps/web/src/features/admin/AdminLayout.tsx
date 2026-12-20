import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-3 text-slate-200">
      <div>
        <div className="mb-4 flex items-center justify-between gap-2 px-1">
          {!collapsed && (
            <div>
              <div
                className="text-lg font-bold tracking-[0.12em] text-white"
                style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
              >
                FOG MODE <span style={{ color: '#E8A317' }}>OPS</span>
              </div>
              <div className="font-mono text-[9px] text-slate-400">CONTROL CENTRE</div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden rounded-lg border border-white/15 p-1.5 text-slate-300 hover:bg-white/10 lg:block"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="space-y-4" aria-label="Admin navigation">
          {NAV_SECTIONS.map((sec) => (
            <div key={sec.title}>
              {!collapsed && (
                <div className="mb-1.5 px-2 font-mono text-[10px] font-bold tracking-[0.14em] text-slate-400">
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
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition"
                      style={{
                        background: active ? 'rgba(47, 111, 222, 0.25)' : 'transparent',
                        color: active ? '#fff' : '#cbd5e1',
                        borderLeft: active ? '3px solid #E8A317' : '3px solid transparent',
                      }}
                      title={collapsed ? label : undefined}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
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
        <div className="rounded-xl border border-white/10 bg-black/25 p-2.5 font-mono text-[10px] text-slate-400">
          <div>Store: {snapshot.storeMode.toUpperCase()}</div>
          <div>Synced: {lastSyncedAt ?? 'just now'}</div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen" style={{ background: '#060E18', color: '#E2E8F0' }}>
      {/* Desktop collapsible sidebar */}
      <aside
        className="hidden shrink-0 border-r border-white/10 transition-all duration-200 lg:block"
        style={{ width: collapsed ? 68 : 244, background: '#0B1524' }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex bg-black/60 lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-[250px] border-r border-white/15"
              style={{ background: '#0B1524' }}
            >
              <div className="flex justify-end p-2">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-slate-300"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5"
          style={{ background: 'rgba(11, 21, 36, 0.92)', backdropFilter: 'blur(8px)' }}
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-white/15 p-1.5 text-slate-200 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-mono text-xs font-bold text-white">
              FOG MODE OPS · CONTROL CENTRE
            </span>
            <span
              className="rounded-full px-2 py-0.5 font-mono text-[9px] font-bold"
              style={{ background: '#E8A317', color: '#1b1400' }}
            >
              SIMULATED
            </span>
          </div>

          <div className="flex items-center gap-2">
            {user && (
              <span className="hidden font-mono text-[11px] text-slate-300 sm:inline">
                {user.name} ({user.role})
              </span>
            )}
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="rounded-lg border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10"
            >
              Passenger Portal
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/login', { replace: true });
              }}
              className="rounded-lg border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
