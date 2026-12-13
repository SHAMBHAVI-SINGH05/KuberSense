import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useUi } from '../context/UiContext';
import Icon from './Icon';
import { Loading } from './ui';

const NAV = [
  { group: 'Overview', items: [['/dashboard', 'Dashboard', 'dashboard'], ['/workloads', 'Workloads', 'workloads']] },
  { group: 'Scans', items: [['/scans/new', 'New scan', 'scan'], ['/history', 'History', 'history'], ['/compare', 'Compare', 'compare']] },
  { group: 'Plan', items: [['/cost-planner', 'Cost planner', 'cost'], ['/policies', 'Policies', 'policy'], ['/rules', 'Rules library', 'rules']] },
  { group: 'Account', items: [['/settings', 'Settings', 'settings']] },
];

const linkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-raised hover:text-ink'}`;

// Shared frame for logged-in pages: sidebar on the left, the current page on the right.
// On phones the sidebar is hidden behind a menu button.
export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useUi();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  async function onLogout() {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  return (
    <div className="min-h-screen lg:flex">
      <header className="no-print flex items-center gap-3 border-b border-line bg-surface px-4 py-3 lg:hidden">
        <button type="button" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}><Icon name="menu" /></button>
        <span className="font-semibold">KubeSense</span>
      </header>

      <aside className={`no-print ${open ? 'flex' : 'hidden'} w-full shrink-0 flex-col border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:border-r`}>
        <Link to="/dashboard" className="hidden items-center gap-2 px-5 py-5 font-semibold lg:flex">
          <span className="text-accent"><Icon name="workloads" className="h-6 w-6" /></span> KubeSense
        </Link>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3">
          {NAV.map(({ group, items }) => (
            <div key={group}>
              <p className="mb-1 px-3 text-xs text-muted">{group}</p>
              {items.map(([to, label, icon]) => (
                <NavLink key={to} to={to} className={linkClass}><Icon name={icon} /> {label}</NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-1 border-t border-line p-3">
          <span className="min-w-0 flex-1 truncate px-2 text-sm">{user.name}</span>
          <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`Use ${theme === 'dark' ? 'light' : 'dark'} theme`} title="Change theme"
            className="rounded-lg p-2 text-muted hover:bg-raised hover:text-ink">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <button type="button" onClick={onLogout} aria-label="Log out" title="Log out"
            className="rounded-lg p-2 text-muted hover:bg-raised hover:text-ink">
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">
          <Suspense fallback={<Loading />}><Outlet /></Suspense>
        </div>
      </main>
    </div>
  );
}
