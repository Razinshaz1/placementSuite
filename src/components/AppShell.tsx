import { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Briefcase,
  FileSearch,
  FileText,
  ListChecks,
  Gauge,
  Settings,
  ShieldCheck,
  Menu,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  OVERVIEW_ROUTE,
  PIPELINE_ROUTES,
  SYSTEM_ROUTES,
  getRouteByPath,
  type SuiteRoute,
} from '../data/routes';
import { usePlacementSuite } from '../store/usePlacementSuite';
import { NotificationBell } from './NotificationBell';

const ROUTE_ICONS: Record<string, LucideIcon> = {
  '/': LayoutGrid,
  '/jobs': Briefcase,
  '/analyze': FileSearch,
  '/resume': FileText,
  '/applications': ListChecks,
  '/dashboard': Gauge,
  '/settings': Settings,
  '/proof': ShieldCheck,
};

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.split('@')[0] || 'U';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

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
      <Icon
        size={15}
        strokeWidth={1.75}
        className="nav-item__icon"
        aria-hidden="true"
      />
      <span className="nav-item__label">{route.shortTitle}</span>
    </NavLink>
  );
}

export function AppShell() {
  const [sidebarOpenForPath, setSidebarOpenForPath] = useState<string | null>(
    null,
  );
  const location = useLocation();
  const navigate = useNavigate();
  const { state, user, signOut } = usePlacementSuite();
  const sidebarOpen = sidebarOpenForPath === location.pathname;
  const isProfileRoute = location.pathname === '/profile';
  const currentRoute = getRouteByPath(location.pathname);
  const topbarLabel = isProfileRoute ? 'Profile' : currentRoute.shortTitle;

  const isWideRoute =
    location.pathname === '/resume' || location.pathname === '/analyze';

  const accountName =
    state.profile.displayName || user?.displayName || user?.email || 'Account';
  const accountEmail = user?.email ?? '';
  const accountInitials = getInitials(
    state.profile.displayName || user?.displayName || '',
    accountEmail,
  );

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
    if (isProfileRoute) {
      document.title = 'Profile — The Placement Suite';
      return;
    }
    document.title =
      currentRoute.path === '/'
        ? 'The Placement Suite'
        : `${currentRoute.shortTitle} — The Placement Suite`;
  }, [currentRoute, isProfileRoute]);

  const handleSignOut = async () => {
    setSidebarOpenForPath(null);
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="shell">
      <div
        className={
          sidebarOpen
            ? 'sidebar-backdrop sidebar-backdrop--open no-print'
            : 'sidebar-backdrop no-print'
        }
        onClick={() => setSidebarOpenForPath(null)}
        aria-hidden="true"
      />

      <aside
        className={
          sidebarOpen ? 'sidebar sidebar--open no-print' : 'sidebar no-print'
        }
        aria-label="Primary navigation"
      >
        <div className="sidebar__header">
          <Link
            to="/"
            className="brand"
            onClick={() => setSidebarOpenForPath(null)}
          >
            <span className="brand__mark" aria-hidden="true">
              PS
            </span>
            <span className="brand__name">The Placement Suite</span>
          </Link>
          <button
            type="button"
            className="sidebar__close"
            onClick={() => setSidebarOpenForPath(null)}
            aria-label="Close navigation menu"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <nav className="sidebar__nav">
          <div className="nav-section">
            <SidebarNavItem
              route={OVERVIEW_ROUTE}
              onSelect={() => setSidebarOpenForPath(null)}
            />
          </div>

          <div className="nav-section">
            {PIPELINE_ROUTES.map((route) => (
              <SidebarNavItem
                key={route.path}
                route={route}
                onSelect={() => setSidebarOpenForPath(null)}
              />
            ))}
          </div>

          <div className="nav-section">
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
          <Link
            to="/profile"
            className={isProfileRoute ? 'acct-link acct-link--active' : 'acct-link'}
            onClick={() => setSidebarOpenForPath(null)}
            title="Open profile settings"
          >
            <span className="profile-avatar-sm" aria-hidden="true">
              {state.profile.avatarDataUrl ? (
                <img src={state.profile.avatarDataUrl} alt="" />
              ) : (
                accountInitials
              )}
            </span>
            <span className="acct-link__meta">
              <span className="acct-link__name">{accountName}</span>
              {accountEmail && accountName !== accountEmail ? (
                <span className="acct-link__email">{accountEmail}</span>
              ) : null}
            </span>
          </Link>
          <button
            type="button"
            className="acct__action"
            onClick={() => void handleSignOut()}
          >
            Sign out
          </button>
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
              <Menu size={16} strokeWidth={1.75} />
            </button>
            <span className="breadcrumb">{topbarLabel}</span>
          </div>

          <div className="topbar__right">
            <NotificationBell />
          </div>
        </header>

        <main
          className={isWideRoute ? 'workspace workspace--full' : 'workspace'}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
