import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Archive,
  ChevronDown,
  Home,
  LogOut,
  NotebookPen,
  Search,
  Settings,
  Star,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/favorites', label: 'Favorites', icon: Star },
  { to: '/archive', label: 'Archive', icon: Archive },
  { to: '/trash', label: 'Trash', icon: Trash2 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const handleCreateAccount = async () => {
    setMenuOpen(false);
    await logout();
    navigate('/signup', { replace: true });
  };

  const initial = user?.name?.trim()?.charAt(0).toUpperCase() || 'U';
  const isDemoUser = user?.email?.endsWith('@notes.local');

  return (
    <>
      <aside className="sidebar" aria-label="Main Navigation">
        <div className="sidebar-top">
          <NavLink to="/home" className="sidebar-brand">
            <div className="sidebar-brand-icon" aria-hidden="true">
              <NotebookPen size={26} />
            </div>
            <div className="sidebar-brand-text">
              <span className="sidebar-brand-title">Notes</span>
              <span className="sidebar-brand-sub">Management App</span>
            </div>
          </NavLink>

          <nav className="sidebar-nav">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                data-tooltip={label}
                aria-label={label}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="sidebar-label">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-bottom">
          <div className="sidebar-divider" />
          <div className="profile-menu-wrap" ref={menuRef}>
            {menuOpen && (
              <div className="profile-dropdown" role="menu">
                {isDemoUser && (
                  <button
                    type="button"
                    className="profile-dropdown-item"
                    role="menuitem"
                    onClick={handleCreateAccount}
                  >
                    <UserPlus size={16} />
                    Sign Up / Login
                  </button>
                )}
                <button
                  type="button"
                  className="profile-dropdown-item danger"
                  role="menuitem"
                  onClick={handleLogout}
                >
                  <LogOut size={16} />
                  Logout
                </button>
              </div>
            )}

            <button
              type="button"
              className="profile-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="User profile menu"
            >
              <div className="profile-avatar" aria-hidden="true">
                {initial}
              </div>
              <div className="profile-info">
                <span className="profile-name">{user?.name || 'User'}</span>
              </div>
              <ChevronDown
                size={16}
                className="profile-chevron"
                style={{
                  transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 150ms ease',
                }}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Soft bottom wave decoration */}
        <svg
          className="sidebar-wave"
          viewBox="0 0 246 120"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,38 C65,86 140,8 246,54 L246,120 L0,120 Z"
            fill="rgba(255,255,255,0.24)"
          />
          <path
            d="M0,68 C82,26 168,98 246,62 L246,120 L0,120 Z"
            fill="rgba(255,255,255,0.16)"
          />
        </svg>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-nav" aria-label="Mobile Navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            aria-label={label}
            className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
