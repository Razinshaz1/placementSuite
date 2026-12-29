import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, X } from 'lucide-react';
import type { NotificationPriority } from '../store/notificationEngine';
import { usePlacementSuite } from '../store/usePlacementSuite';

function priorityDotClass(priority: NotificationPriority): string {
  if (priority === 'High') return 'status-dot status-dot--err';
  if (priority === 'Medium') return 'status-dot status-dot--warn';
  return 'status-dot';
}

export function NotificationBell() {
  const {
    notifications,
    dismissedNotificationsCount,
    dismissNotification,
    restoreDismissedNotifications,
  } = usePlacementSuite();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div className="notif-wrap" ref={containerRef}>
      <button
        type="button"
        className={open ? 'notif-btn notif-btn--open' : 'notif-btn'}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Notifications (${notifications.length} active)`}
      >
        <Bell size={16} strokeWidth={1.75} aria-hidden="true" />
        {notifications.length > 0 ? <span className="notif-dot" aria-hidden="true" /> : null}
      </button>

      {open ? (
        <div
          className="notif-panel"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="notif-panel__header">
            <span className="notif-panel__title">Notifications</span>
            <span className="notif-panel__count tabular">
              {notifications.length}
            </span>
          </div>

          {notifications.length === 0 ? (
            <div className="notif-empty">
              <p className="notif-empty__text">You&apos;re all caught up.</p>
              {dismissedNotificationsCount > 0 ? (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={restoreDismissedNotifications}
                >
                  Restore {dismissedNotificationsCount} dismissed
                </button>
              ) : null}
            </div>
          ) : (
            <div className="notif-list">
              {notifications.map((item) => (
                <div key={item.id} className="notif-item">
                  <div className="notif-item__top">
                    <span className={priorityDotClass(item.priority)}>
                      {item.priority}
                    </span>
                    <button
                      type="button"
                      className="notif-dismiss"
                      onClick={() => dismissNotification(item.id)}
                      aria-label={`Dismiss: ${item.message}`}
                    >
                      <X size={13} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                  <p className="notif-item__msg">{item.message}</p>
                  <Link
                    to={item.actionPath}
                    className="link-blue"
                    onClick={() => setOpen(false)}
                  >
                    {item.actionLabel}
                    <ArrowRight size={13} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              ))}
              {dismissedNotificationsCount > 0 ? (
                <div className="notif-panel__footer">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={restoreDismissedNotifications}
                  >
                    Restore {dismissedNotificationsCount} dismissed
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
