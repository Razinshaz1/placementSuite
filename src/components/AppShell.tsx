import { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  Compass,
  FileSearch,
  FileText,
  ListChecks,
  Gauge,
  Settings,
  ShieldCheck,
  Menu,
  X,
  ArrowRight,
  LogIn,
  LogOut,
  type LucideIcon,
} from 'lucide-react';
import {
  OVERVIEW_ROUTE,
  PIPELINE_ROUTES,
  SYSTEM_ROUTES,
  getRouteByPath,
  getPipelineNeighbors,
  type SuiteRoute,
} from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';
import { isSupabaseConfigured } from '../lib/supabase';
import { LoginModal } from './LoginModal';
import { NotificationBell } from './NotificationBell';

const ROUTE_ICONS: Record<string, LucideIcon> = {
  '/': LayoutGrid,
  '/jobs': Compass,
  '/analyze': FileSearch,
  '/resume': FileText,
  '/applications': ListChecks,
  '/dashboard': Gauge,
  '/settings': Settings,
  '/proof': ShieldCheck,
};

function SidebarNavItem({
  route,
  onSelect,
}: {
  route: SuiteRoute;
  onSelect: () => void;
}) {
  const Icon = ROUTE_ICONS[route.path] ?? LayoutGrid;
  return (
    <NavLink
      to={route.path}
      end={route.path === '/'}
      onClick={onSelect}
      className={({ isActive }) =>
        isActive ? 'nav-item nav-item--active' : 'nav-item'
      }
    >
      <Icon size={16} strokeWidth={1.75} className="nav-item__icon" aria-hidden="true" />
      <span className="nav-item__label">{route.shortTitle}</span>
      {route.stepNumber ? (
        <span className="nav-item__step">{route.stepNumber}</span>
      ) : null}
    </NavLink>
  );
}

export function AppShell() {
  const [sidebarOpenForPath, setSidebarOpenForPath] = useState<string | null>(null);
  const location = useLocation();
  const { state, storageKey, user, openLoginModal, signOut } =
    usePlacementSuite();
  const sidebarOpen = sidebarOpenForPath === location.pathname;
  const currentRoute = getRouteByPath(location.pathname);
  const { next: nextPipelineRoute } = getPipelineNeighbors(location.pathname);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpenForPath(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    document.title =
      currentRoute.path === '/'
        ? 'The Placement Suite — Placement Operating System'
        : `${currentRoute.title} — The Placement Suite`;
  }, [currentRoute]);

  const topbarAction =
    currentRoute.path === '/'
      ? { label: 'Start: Job Intelligence', path: '/jobs' }
      : nextPipelineRoute
        ? { label: `Next: ${nextPipelineRoute.shortTitle}`, path: nextPipelineRoute.path }
        : currentRoute.path === '/dashboard'
          ? { label: 'View Proof', path: '/proof' }
          : { label: 'Overview', path: '/' };

  return (
    <div className="shell">
      <div
        className={sidebarOpen ? 'sidebar-backdrop sidebar-backdrop--open no-print' : 'sidebar-backdrop no-print'}
        onClick={() => setSidebarOpenForPath(null)}
        aria-hidden="true"
      />

      <aside
        className={sidebarOpen ? 'sidebar sidebar--open no-print' : 'sidebar no-print'}
        aria-label="Primary navigation"
      >
        <div className="sidebar__header">
          <Link to="/" className="brand" onClick={() => setSidebarOpenForPath(null)}>
            <span className="brand__mark" aria-hidden="true">
              PS
            </span>
            <span className="brand__text">
              <span className="brand__name">The Placement Suite</span>
              <span className="brand__sub">Placement OS · v0.1</span>
            </span>
          </Link>
          <button
            type="button"
            className="sidebar__close"
            onClick={() => setSidebarOpenForPath(null)}
            aria-label="Close navigation menu"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <nav className="sidebar__nav">
          <div className="nav-group">
            <div className="nav-group__label">Suite</div>
            <SidebarNavItem
              route={OVERVIEW_ROUTE}
              onSelect={() => setSidebarOpenForPath(null)}
            />
          </div>

          <div className="nav-group">
            <div className="nav-group__label">Pipeline Modules</div>
            {PIPELINE_ROUTES.map((route) => (
              <SidebarNavItem
                key={route.path}
                route={route}
                onSelect={() => setSidebarOpenForPath(null)}
              />
            ))}
          </div>

          <div className="nav-group">
            <div className="nav-group__label">System</div>
            {SYSTEM_ROUTES.map((route) => (
              <SidebarNavItem
                key={route.path}
                route={route}
                onSelect={() => setSidebarOpenForPath(null)}
              />
            ))}
          </div>
        </nav>

        <div className="sidebar__footer">
          {user ? (
            <div className="user-footer">
              <div className="user-footer__info">
                <span className="shell-status">
                  <span className="shell-status__dot" aria-hidden="true" />
                  <span>Cloud Synced</span>
                </span>
                <span className="user-footer__email" title={user.email ?? ''}>
                  {user.email ?? 'Signed in'}
                </span>
              </div>
              <button
                type="button"
                className="btn-compact"
                onClick={() => void signOut()}
              >
                <LogOut size={12} strokeWidth={1.9} aria-hidden="true" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="user-footer">
              <div className="user-footer__info">
                <span className="shell-status">
                  <span className="shell-status__dot" aria-hidden="true" />
                  <span>Guest · Local Only</span>
                </span>
                <span className="shell-status__meta">
                  Key: <span className="font-mono">{storageKey}</span>
                </span>
              </div>
              {isSupabaseConfigured ? (
                <button
                  type="button"
                  className="btn-compact"
                  onClick={openLoginModal}
                >
                  <LogIn size={12} strokeWidth={1.9} aria-hidden="true" />
                  Sign In
                </button>
              ) : null}
            </div>
          )}
          <div className="shell-status__meta">
            Placement Score: {state.readinessScore.total}/100 ·{' '}
            {state.jobMatches.length} jobs · {state.applications.length} apps
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar no-print">
          <div className="topbar__left">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setSidebarOpenForPath(location.pathname)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <Link to="/" className="breadcrumb__root">
                The Placement Suite
              </Link>
              <span className="breadcrumb__sep" aria-hidden="true">
                /
              </span>
              <span className="breadcrumb__current">{currentRoute.shortTitle}</span>
            </nav>
          </div>

          <div className="topbar__right">
            <Link
              to="/dashboard"
              className="score-pill"
              aria-label={`Placement Score ${state.readinessScore.total} out of 100`}
            >
              <span>Placement Score:</span>
              <strong className="score-pill__value">
                {state.readinessScore.total} / 100
              </strong>
            </Link>
            <NotificationBell />
            <div className="phase-badge">
              <span>Route</span>
              <span className="phase-badge__route">{currentRoute.path}</span>
            </div>
            <Link to={topbarAction.path} className="topbar__next">
              <span>{topbarAction.label}</span>
              <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main className="workspace">
          <Outlet />
        </main>

        <footer className="workspace-footer no-print">
          <span>The Placement Suite · Unified Placement OS</span>
          <div className="workspace-footer__links">
            <Link to="/settings">Settings</Link>
            <Link to="/proof">Proof &amp; Verification</Link>
          </div>
        </footer>
      </div>

      <LoginModal />
    </div>
  );
}
