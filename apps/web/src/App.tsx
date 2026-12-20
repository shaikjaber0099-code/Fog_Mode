import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'framer-motion';
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AlternativesSheet } from './components/AlternativesSheet';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FogCanvas } from './components/FogCanvas';
import { GuidedDemoBar } from './components/GuidedDemoBar';
import { OfflineBanner } from './components/OfflineBanner';
import { StationBackground } from './components/StationBackground';
import { TicketSkeleton } from './components/TicketSkeleton';
import {
  NavTrainIndicator,
  RouteProgressBar,
  TrainPassCurtain,
} from './components/TrainTransition';
import { FogModeProvider, useFogMode } from './context/FogModeContext';
import { NetworkExtensionProvider } from './context/NetworkExtensionContext';
import { AuthGate, AuthProvider, PassengerJourneySync, UserHeaderChip } from './features/auth';
import { CustomJourneyButton } from './features/custom-journey';
import { EmptyJourneyGuard } from './features/journey-picker';
import { HowItWorksButton, WelcomeOverlay } from './features/guided-experience';
import { t } from './i18n/strings';

// Lazy-loaded pages
const LivePage = lazy(() => import('./pages/LivePage').then((m) => ({ default: m.LivePage })));
const PlanPage = lazy(() => import('./pages/PlanPage').then((m) => ({ default: m.PlanPage })));
const BookPage = lazy(() => import('./pages/BookPage').then((m) => ({ default: m.BookPage })));
const AlertsPage = lazy(() => import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage })));
const TripNewPage = lazy(() => import('./pages/TripNewPage').then((m) => ({ default: m.TripNewPage })));
const TicketsPage = lazy(() => import('./pages/TicketsPage').then((m) => ({ default: m.TicketsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })));
const HelpPage = lazy(() => import('./pages/HelpPage').then((m) => ({ default: m.HelpPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const StationsPage = lazy(() => import('./pages/StationsPage').then((m) => ({ default: m.StationsPage })));
const StationDetailPage = lazy(() => import('./pages/StationDetailPage').then((m) => ({ default: m.StationDetailPage })));
const TrainDetailPage = lazy(() => import('./pages/TrainDetailPage').then((m) => ({ default: m.TrainDetailPage })));
const AdminPortalRoutes = lazy(() => import('./features/admin').then((m) => ({ default: m.AdminPortalRoutes })));

function routeIndex(pathname: string): number {
  if (pathname.startsWith('/plan')) return 1;
  if (pathname.startsWith('/book')) return 2;
  if (pathname.startsWith('/alerts')) return 3;
  if (
    pathname.startsWith('/settings') ||
    pathname.startsWith('/tickets') ||
    pathname.startsWith('/history') ||
    pathname.startsWith('/help') ||
    pathname.startsWith('/trip')
  ) {
    return 4;
  }
  return 0;
}

function useIsMobile(breakpoint = 900): boolean {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < breakpoint : false,
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);
  return mobile;
}

function RoutedShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const systemReduced = useReducedMotion();
  const mobile = useIsMobile(900);
  const {
    snap,
    trips,
    activeTrip,
    selectTrip,
    unreadAlerts,
    toastMsg,
    fxClass,
    shaking,
    sheetOpen,
    setSheetOpen,
    handleCycleTheme,
    settings,
  } = useFogMode();

  const reduced = Boolean(systemReduced || settings.reduceMotion);
  const strings = t(settings.language);
  const mainRef = useRef<HTMLElement | null>(null);

  const navTabs = [
    { path: '/', label: strings.nav.live, index: 0 },
    { path: '/plan', label: strings.nav.plan, index: 1 },
    { path: '/book', label: strings.nav.book, index: 2 },
    { path: '/alerts', label: strings.nav.alerts, index: 3 },
    { path: '/settings', label: strings.nav.more, index: 4 },
  ];

  const [showSplash, setShowSplash] = useState(true);
  const [transitionKey, setTransitionKey] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const prevIdxRef = useRef<number>(routeIndex(location.pathname));

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const currIdx = routeIndex(location.pathname);
    if (currIdx !== prevIdxRef.current) {
      setDirection(currIdx > prevIdxRef.current ? 1 : -1);
      setTransitionKey((k) => k + 1);
      prevIdxRef.current = currIdx;
      if (!location.hash) {
        window.scrollTo({ top: 0 });
      }
      // Focus management after navigation for accessibility
      window.setTimeout(() => mainRef.current?.focus({ preventScroll: true }), 120);
    }
  }, [location.pathname, location.hash]);

  const activeIdx = routeIndex(location.pathname);

  if (location.pathname.startsWith('/admin')) {
    return <Suspense fallback={<TicketSkeleton />}><AdminPortalRoutes /></Suspense>;
  }

  return (
    <>
      {/* Splash overlay */}
      <div
        className={`fm-splash ${showSplash ? '' : 'hide'}`}
        onClick={() => setShowSplash(false)}
        role="button"
        aria-label="Skip splash screen"
      >
        <div>
          <h1
            className="m-0 font-bold"
            style={{
              fontFamily: "'Barlow Condensed', sans-serif",
              fontSize: '54px',
              letterSpacing: '0.2em',
            }}
          >
            FOG MODE
          </h1>
          <p className="mt-1 opacity-70">{strings.splashHeadline}</p>
          <div className="fm-rail">
            <b />
          </div>
        </div>
      </div>

      {/* Persistent animated Indian train-station background behind all pages */}
      <StationBackground />

      {/* Ambient two-layer parallax fog */}
      <FogCanvas fogDensity={snap.evaluation.fogDensity} status={snap.evaluation.status} />

      {/* Full-screen radial status flash */}
      <div className={`fm-fx ${fxClass}`} aria-hidden="true" />

      {/* Train-passing-through route transition curtain */}
      <TrainPassCurtain triggerKey={transitionKey} direction={direction} mobile={mobile} />

      {/* Global Ctrl+K Command Palette & ? shortcuts */}
      <CommandPalette />

      {/* Top toast */}
      <div
        role="status"
        aria-live="polite"
        className="fixed left-1/2 z-[50] max-w-[88%] rounded-xl px-3.5 py-2.5 text-[13px] font-medium shadow-lg"
        style={{
          top: '68px',
          background: 'var(--ink)',
          color: 'var(--bg)',
          transform: toastMsg ? 'translate(-50%, 0)' : 'translate(-50%, -180%)',
          opacity: toastMsg ? 1 : 0,
          visibility: toastMsg ? 'visible' : 'hidden',
          pointerEvents: toastMsg ? 'auto' : 'none',
          transition: toastMsg
            ? 'transform 0.45s cubic-bezier(0.2, 1.2, 0.3, 1), opacity 0.2s ease, visibility 0s'
            : 'transform 0.45s cubic-bezier(0.2, 1.2, 0.3, 1), opacity 0.2s ease, visibility 0s linear 0.45s',
        }}
      >
        {toastMsg}
      </div>

      <div className={`fm-shell ${shaking ? 'fm-shake' : ''}`}>
        <OfflineBanner />

        {/* Shared Header with trip switcher dropdown, tabs, SIMULATED badge & theme toggle */}
        <header className="fm-topbar">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="border-0 bg-transparent p-0 font-bold whitespace-nowrap"
              style={{
                fontFamily: "'Barlow Condensed', sans-serif",
                fontSize: '24px',
                letterSpacing: '0.08em',
                color: 'var(--ink)',
              }}
            >
              FOG<span style={{ color: 'var(--info)' }}> MODE</span>
            </button>

            {/* Trip switcher dropdown (header) */}
            {trips.length > 0 && (
              <select
                aria-label="Switch saved trip"
                value={activeTrip?.journey.id ?? ''}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    navigate('/trip/new');
                  } else {
                    selectTrip(e.target.value);
                  }
                }}
                className="hidden max-w-[180px] rounded-lg border px-2 py-1 font-mono text-[11px] sm:block"
                style={{
                  background: 'var(--bg)',
                  borderColor: 'var(--line)',
                  color: 'var(--ink)',
                }}
              >
                {trips.map((tr) => (
                  <option key={tr.journey.id} value={tr.journey.id}>
                    {tr.label}
                  </option>
                ))}
                <option value="__new__">+ Add my trip…</option>
              </select>
            )}
            <CustomJourneyButton />
          </div>

          {/* Desktop top tabs with sliding train-head indicator */}
          <nav className="fm-top-tabs" aria-label="Main navigation">
            {navTabs.map((item) => {
              const active = activeIdx === item.index;
              return (
                <button
                  key={item.path}
                  type="button"
                  className={active ? 'on' : ''}
                  onClick={() => navigate(item.path)}
                >
                  <span>{item.label}</span>
                  {item.path === '/alerts' && unreadAlerts > 0 && (
                    <b
                      className="rounded-full px-1.5 py-[1px] text-[10px] text-white"
                      style={{ background: 'var(--crit)' }}
                    >
                      {unreadAlerts}
                    </b>
                  )}
                  {active && <NavTrainIndicator layoutId="desktop-nav-train" />}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <HowItWorksButton />
            <button
              type="button"
              onClick={() => navigate('/stations')}
              className="hidden rounded-full border px-2.5 py-[3px] text-[10px] font-semibold tracking-[0.08em] sm:inline-block"
              style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            >
              NETWORK
            </button>
            <span
              className="rounded-full px-2.5 py-[3px] text-[10px] font-semibold tracking-[0.12em]"
              style={{ background: '#E8A317', color: '#1b1400' }}
              aria-label="Simulated data mode active"
            >
              {strings.simulatedLabel}
            </span>
            <UserHeaderChip />
            <button
              type="button"
              onClick={handleCycleTheme}
              aria-label="Toggle theme"
              title="Switch theme: Platform at Dawn / Night Platform / Signal Lamp"
              className="grid h-[34px] w-[34px] place-items-center rounded-full border text-base"
              style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            >
              ◐
            </button>
          </div>

          <RouteProgressBar triggerKey={transitionKey} />
        </header>

        {/* Single routed page area with Suspense ticket skeleton + per-page ErrorBoundary */}
        <main ref={mainRef} tabIndex={-1} className="fm-route-main outline-none">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={
                reduced
                  ? { opacity: 0 }
                  : mobile
                    ? { opacity: 0, y: direction > 0 ? 18 : -18 }
                    : { opacity: 0, x: direction > 0 ? 22 : -22 }
              }
              animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, y: 0 }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : mobile
                    ? { opacity: 0, y: direction > 0 ? -18 : 18 }
                    : { opacity: 0, x: direction > 0 ? -22 : 22 }
              }
              transition={{
                duration: reduced ? 0.15 : 0.24,
                ease: [0.35, 0.05, 0.25, 1],
              }}
            >
              <ErrorBoundary pageName={location.pathname}>
                <EmptyJourneyGuard>
                  <Suspense fallback={<TicketSkeleton />}>
                  <Routes location={location}>
                    <Route path="/" element={<LivePage mobile={mobile} />} />
                    <Route path="/live" element={<LivePage mobile={mobile} />} />
                    <Route path="/plan" element={<PlanPage mobile={mobile} />} />
                    <Route path="/book" element={<BookPage />} />
                    <Route path="/alerts" element={<AlertsPage mobile={mobile} />} />
                    <Route path="/trip/new" element={<TripNewPage />} />
                    <Route path="/tickets" element={<TicketsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/history" element={<HistoryPage />} />
                    <Route path="/help" element={<HelpPage />} />
                    <Route path="/stations" element={<StationsPage />} />
                    <Route path="/station/:code" element={<StationDetailPage />} />
                    <Route path="/train/:number" element={<TrainDetailPage />} />
                    <Route path="/app" element={<LivePage mobile={mobile} />} />
                    <Route path="/app/plan" element={<PlanPage mobile={mobile} />} />
                    <Route path="/app/book" element={<BookPage />} />
                    <Route path="/app/alerts" element={<AlertsPage mobile={mobile} />} />
                    <Route path="/app/settings" element={<SettingsPage />} />
                    <Route path="/app/*" element={<LivePage mobile={mobile} />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
                </EmptyJourneyGuard>
              </ErrorBoundary>
            </motion.div>
          </AnimatePresence>

          <footer className="mt-5 text-center text-[11px]" style={{ color: 'var(--mute)' }}>
            SIMULATED data · not live railway data · availability not verified · Ctrl+K for commands
          </footer>
        </main>
      </div>

      {/* 60s guided demo caption bar */}
      <GuidedDemoBar />

      {/* Mobile bottom 5-tab navigation (<900px): Live, Plan, Book, Alerts, More */}
      <nav className="fm-nav" aria-label="Mobile navigation">
        {navTabs.map((item) => {
          const active = activeIdx === item.index;
          return (
            <button
              key={item.path}
              type="button"
              className={active ? 'on' : ''}
              onClick={() => navigate(item.path)}
            >
              {active && <NavTrainIndicator layoutId="mobile-nav-train" />}
              <span>{item.label}</span>
              {item.path === '/alerts' && unreadAlerts > 0 && (
                <b
                  className="ml-1 rounded-full px-1.5 py-[1px] text-[10px] text-white"
                  style={{ background: 'var(--crit)' }}
                >
                  {unreadAlerts}
                </b>
              )}
            </button>
          );
        })}
      </nav>

      {/* Auto-opening next-trains sheet on first CRITICAL */}
      <AlternativesSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        alternatives={snap.alternatives}
        fromCode="VIJAYAWADA"
        toCode="CHENNAI"
        disclaimer="SIMULATED timetable. Availability not verified. No booking."
      />
      <WelcomeOverlay />
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <AuthGate>
            <FogModeProvider>
              <PassengerJourneySync />
              <NetworkExtensionProvider>
                <RoutedShell />
              </NetworkExtensionProvider>
            </FogModeProvider>
          </AuthGate>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
