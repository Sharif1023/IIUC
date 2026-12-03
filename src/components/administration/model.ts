export const consoleViews = {
  overview: { label: "Overview", permission: "admin.dashboard.read", group: "Workspace" },
  content: { label: "Website content", permission: "cms.read", group: "Publishing" },
  media: { label: "Media library", permission: "media.read", group: "Publishing" },
  homepage: { label: "Homepage", permission: "settings.read", group: "Publishing" },
  navigation: { label: "Navigation", permission: "settings.read", group: "Publishing" },
  settings: { label: "University settings", permission: "settings.read", group: "Administration" },
  users: { label: "Users", permission: "identity.manage", group: "Administration" },
  roles: { label: "Roles and permissions", permission: "identity.manage", group: "Administration" },
  audit: { label: "Audit log", permission: "audit.read", group: "Administration" },
} as const;

export type ConsoleView = keyof typeof consoleViews;
export function isConsoleView(value: string): value is ConsoleView {
  return Object.hasOwn(consoleViews, value);
}

export type ConsoleUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions?: string[];
  roles?: string[];
};
export function hasPermission(user: ConsoleUser, permission: string) {
  return user.permissions?.includes(permission) || user.permissions?.includes("*") || false;
}
export function consolePath(view: ConsoleView) {
  return view === "overview" ? "/administration" : "/administration/" + view;
}
export function dateLabel(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ?
    new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(date) : "—";
}
export function humanize(value: string) {
  return value.replace(/[-_.]/g, " ").replace(/^\w/, letter => letter.toUpperCase());
}

