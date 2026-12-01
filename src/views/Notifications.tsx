import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  ClipboardCheck,
  ShieldAlert,
  UserCheck,
  FileText,
  BadgeCheck,
  CalendarDays,
  Inbox,
  Trash2,
  CheckCheck,
  type LucideIcon,
} from "lucide-react";
import { useNotifications, formatNotificationTime } from "../hooks/useNotifications";
import type { NotificationType } from "../services/api";
import { extractDateFromNotificationMessage, getEventProximity } from "../utils/eventProximity";

const NOTIFICATION_META: Record<NotificationType, { icon: LucideIcon; color: string; label: string }> = {
  REQUIREMENT: { icon: ClipboardCheck, color: "text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20", label: "Requirement" },
  VIOLATION: { icon: ShieldAlert, color: "text-red-500 bg-red-50 dark:bg-red-900/20", label: "Violation" },
  ACCOUNT: { icon: UserCheck, color: "text-blue-500 bg-blue-50 dark:bg-blue-900/20", label: "Account" },
  DOCUMENT: { icon: FileText, color: "text-amber-500 bg-amber-50 dark:bg-amber-900/20", label: "Document" },
  CLEARANCE: { icon: BadgeCheck, color: "text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20", label: "Clearance" },
  EVENT: { icon: CalendarDays, color: "text-blue-500 bg-blue-50 dark:bg-blue-900/20", label: "Event" },
  SYSTEM: { icon: Bell, color: "text-primary-900 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20", label: "System" },
};

const Notifications = () => {
  const navigate = useNavigate();
  const { notifications, unreadCount, loading, error, markRead, markAllRead, remove } = useNotifications({
    limit: 100,
    pollIntervalMs: 30_000,
  });
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const visible = filter === "unread" ? notifications.filter((n) => !n.isRead) : notifications;

  const openNotification = (id: string, link: string | null) => {
    void markRead(id);
    if (link) navigate(link);
  };

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Activity Center</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Clearance updates, violation notices, documents, and campus events.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void markAllRead()}
          disabled={unreadCount === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-primary-900 text-white text-[10px] font-black uppercase tracking-widest hover:bg-primary-800 disabled:bg-gray-200 dark:disabled:bg-gray-800 disabled:text-gray-400 transition-colors"
        >
          <CheckCheck size={14} />
          Mark all read
        </button>
      </div>

      <div className="flex items-center gap-2">
        {(["all", "unread"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors ${
              filter === tab
                ? "bg-primary-900 text-white"
                : "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-500 hover:text-primary-900"
            }`}
          >
            {tab === "all" ? `All (${notifications.length})` : `Unread (${unreadCount})`}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
        {loading && notifications.length === 0 ? (
          <div className="p-12 text-center text-xs font-bold text-gray-400 uppercase tracking-widest">Loading…</div>
        ) : error ? (
          <div className="p-12 text-center text-sm text-red-500">{error}</div>
        ) : visible.length === 0 ? (
          <div className="p-16 flex flex-col items-center gap-3 text-center">
            <Inbox size={36} className="text-gray-300 dark:text-gray-600" />
            <p className="text-xs font-black text-gray-400 uppercase tracking-widest">
              {filter === "unread" ? "No unread notifications" : "No notifications yet"}
            </p>
            <p className="text-xs text-gray-400 max-w-sm">
              When SAS verifies a requirement, files a violation, or posts a campus event, it will show up here.
            </p>
          </div>
        ) : (
          visible.map((n) => {
            const meta = NOTIFICATION_META[n.type] ?? NOTIFICATION_META.SYSTEM;
            const Icon = meta.icon;
            const eventDate = n.type === "EVENT" ? extractDateFromNotificationMessage(n.message) : null;
            const eventProx = eventDate ? getEventProximity(eventDate) : null;
            const iconColor = eventProx ? eventProx.notifIcon : meta.color;
            return (
              <div
                key={n.id}
                className={`flex gap-4 p-5 sm:p-6 border-b border-gray-50 dark:border-gray-800 last:border-0 transition-colors ${
                  n.isRead ? "" : "bg-primary-50/40 dark:bg-primary-900/10"
                }`}
              >
                <button
                  type="button"
                  onClick={() => openNotification(n.id, n.link)}
                  className="flex gap-4 flex-1 min-w-0 text-left"
                >
                  <div className={`mt-0.5 p-2.5 rounded-lg shrink-0 h-fit ${iconColor}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-black text-gray-900 dark:text-gray-100 tracking-tight">{n.title}</p>
                      <span className="text-[9px] font-black uppercase tracking-widest text-gray-400 bg-gray-50 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                        {meta.label}
                      </span>
                      {eventProx ? (
                        <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${eventProx.badge}`}>
                          {eventProx.label}
                        </span>
                      ) : null}
                      {!n.isRead && <span className="h-2 w-2 rounded-full bg-primary-900 dark:bg-primary-400" />}
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">{n.message}</p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pt-1">
                      {formatNotificationTime(n.createdAt)}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void remove(n.id)}
                  className="self-start p-2 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                  aria-label="Delete notification"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Notifications;
