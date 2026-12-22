import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, X } from 'lucide-react';
import type { NotificationPriority } from '../store/notificationEngine';
import { usePlacementSuite } from '../store/usePlacementSuite';

function priorityTagClass(priority: NotificationPriority): string {
  if (priority === 'High') return 'tag tag--accent';
  if (priority === 'Medium') return 'tag tag--medium';
  return 'tag';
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
        {notifications.length > 0 ? (
          <span className="notif-badge">{notifications.length}</span>
        ) : null}
      </button>

      {open ? (
        <div
          className="notif-panel"
          role="dialog"
          aria-label="Action nudges and notifications"
        >
          <div className="notif-panel__header">
            <span className="notif-panel__title">Action Nudges</span>
            <span className="font-mono notif-panel__count">
              {notifications.length} active
            </span>
          </div>

          {notifications.length === 0 ? (
            <div className="notif-empty">
              <p className="notif-empty__text">
                All clear — no active nudges derived from your placement state.
              </p>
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
                    <span className={priorityTagClass(item.priority)}>
                      {item.priority}
                    </span>
                    <button
                      type="button"
                      className="notif-dismiss"
                      onClick={() => dismissNotification(item.id)}
                      aria-label={`Dismiss notification: ${item.message}`}
                    >
                      <X size={13} strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                  <p className="notif-item__msg">{item.message}</p>
                  <Link
                    to={item.actionPath}
                    className="inline-link"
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
