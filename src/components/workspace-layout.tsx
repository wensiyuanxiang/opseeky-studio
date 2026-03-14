import { PropsWithChildren, useMemo, useState } from "react";
import {
  AppWindow,
  ChevronLeft,
  ChevronRight,
  Database,
  PanelLeftClose,
  Settings2,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import clsx from "clsx";

import { settingsPath, workspaceNavItems } from "../data/workspace-nav";

type WorkspaceLayoutProps = PropsWithChildren<{
  bootDbPath: string | null;
}>;

export function WorkspaceLayout({ bootDbPath, children }: WorkspaceLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  const activeTitle = useMemo(() => {
    const active = workspaceNavItems.find((item) => item.path === location.pathname);
    if (active) return active.label;
    if (location.pathname === settingsPath) return "Model Center";
    return "Workspace";
  }, [location.pathname]);

  return (
    <div className="workspace-root">
      <aside className={clsx("workspace-sidebar", collapsed && "is-collapsed")}>
        <div className="sidebar-top">
          <div className="brand-row">
            <img src="/opseeky-logo.svg" alt="OpSeeky" />
            {!collapsed ? <span>OpSeeky Desktop</span> : null}
          </div>
          <button type="button" onClick={() => setCollapsed((value) => !value)} className="ghost">
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {workspaceNavItems.map((item) => (
            <NavLink
              key={item.key}
              to={item.path}
              className={({ isActive }) => clsx("sidebar-link", isActive && "is-active")}
              title={collapsed ? item.label : undefined}
            >
              <item.icon size={16} />
              {!collapsed ? (
                <span className="sidebar-link-body">
                  <span>{item.label}</span>
                  <small>{item.description}</small>
                </span>
              ) : null}
              {!collapsed && item.badge ? <span className="sidebar-badge">{item.badge}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <NavLink to={settingsPath} className={({ isActive }) => clsx("sidebar-link", isActive && "is-active")}>
            <Settings2 size={16} />
            {!collapsed ? <span>Personal Model Center</span> : null}
          </NavLink>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-header">
          <div>
            <p className="workspace-caption">
              <AppWindow size={14} />
              Desktop Opportunity Workspace
            </p>
            <h1>{activeTitle}</h1>
          </div>
          <div className="workspace-header-meta">
            <span>
              <PanelLeftClose size={14} />
              Sidebar {collapsed ? "Collapsed" : "Expanded"}
            </span>
            <span title={bootDbPath ?? "Database path unavailable"}>
              <Database size={14} />
              SQLite Ready
            </span>
          </div>
        </header>
        <section className="workspace-content">{children}</section>
      </main>
    </div>
  );
}
