import { useEffect, useState } from 'react';
import { Bell, FolderCog, Moon, Sun, User } from 'lucide-react';
import { api } from '../api/axios';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import CategoryModal from '../components/CategoryModal';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendReminderNotification,
} from '../utils/reminderNotifier';
import type { Category } from '../types';

export default function SettingsPage() {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [notifStatus, setNotifStatus] = useState(() => getNotificationPermission());

  const loadCategories = async () => {
    try {
      const res = await api.get<Category[]>('/categories');
      setCategories(res.data);
    } catch {
      showToast('Could not load categories.', 'error');
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotifStatus(result);
    if (result === 'granted') {
      showToast('Browser reminder notifications enabled!');
      sendReminderNotification('Notifications Active', 'You will be alerted when a note reminder is due.');
    } else if (result === 'denied') {
      showToast('Notifications blocked in browser settings.', 'error');
    } else if (result === 'unsupported') {
      showToast('Browser notifications are not supported here.', 'error');
    }
  };

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-area">
        <Header />
        <main className="settings-page">
          <div className="settings-grid">
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>Settings</h2>

            {/* Appearance */}
            <section className="settings-card">
              <div className="settings-row">
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {isDark ? <Moon size={18} /> : <Sun size={18} />}
                    Appearance
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    Switch between light lavender and dark slate themes.
                  </p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={toggleTheme}>
                  {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                </button>
              </div>
            </section>

            {/* Reminder Notifications */}
            <section className="settings-card">
              <div className="settings-row">
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Bell size={18} />
                    Reminder Notifications
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    Status:{' '}
                    <strong>
                      {notifStatus === 'granted'
                        ? 'Enabled'
                        : notifStatus === 'denied'
                        ? 'Blocked in browser'
                        : notifStatus === 'unsupported'
                        ? 'Not supported in this browser'
                        : 'Not enabled yet'}
                    </strong>
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleEnableNotifications}
                    disabled={notifStatus === 'unsupported'}
                  >
                    {notifStatus === 'granted' ? 'Send Test Alert' : 'Enable Notifications'}
                  </button>
                </div>
              </div>
            </section>

            {/* Categories */}
            <section className="settings-card">
              <div className="settings-row">
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FolderCog size={18} />
                    Note Categories ({categories.length})
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    Create, rename, recolor, or delete custom categories.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setCatModalOpen(true)}
                >
                  Manage Categories
                </button>
              </div>
            </section>

            {/* Account */}
            <section className="settings-card">
              <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <User size={18} />
                Account
              </h3>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                <div>
                  <strong>Name:</strong> {user?.name}
                </div>
                <div style={{ marginTop: '4px' }}>
                  <strong>Email:</strong> {user?.email}
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>

      <CategoryModal
        open={catModalOpen}
        categories={categories}
        onClose={() => setCatModalOpen(false)}
        onCreate={async (name, color) => {
          try {
            await api.post('/categories', { name, color });
            showToast(`Category "${name}" added!`);
            loadCategories();
          } catch {
            showToast('Could not add category.', 'error');
          }
        }}
        onUpdate={async (id, name, color) => {
          try {
            await api.put(`/categories/${id}`, { name, color });
            showToast('Category updated!');
            loadCategories();
          } catch {
            showToast('Could not update category.', 'error');
          }
        }}
        onDelete={async (id) => {
          try {
            await api.delete(`/categories/${id}`);
            showToast('Category deleted.');
            loadCategories();
          } catch {
            showToast('Could not delete category.', 'error');
          }
        }}
      />
    </div>
  );
}
