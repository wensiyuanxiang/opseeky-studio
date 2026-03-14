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
  isZh: boolean;
}>;

export function WorkspaceLayout({ bootDbPath, isZh, children }: WorkspaceLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  const activeTitle = useMemo(() => {
    const active = workspaceNavItems.find((item) => item.path === location.pathname);
    if (active) return isZh ? active.labelZh : active.labelEn;
    if (location.pathname.startsWith("/chat")) {
      return isZh ? "对话首页" : "Chat";
    }
    if (location.pathname.startsWith("/analysis/quick")) {
      return isZh ? "3步快速诊断" : "3-Step Quick Diagnosis";
    }
    if (location.pathname.startsWith("/analysis/deep")) {
      return isZh ? "12步深入分析" : "12-Step Deep Analysis";
    }
    if (location.pathname === settingsPath) return isZh ? "模型设置中心" : "Model Center";
    return isZh ? "工作台" : "Workspace";
  }, [isZh, location.pathname]);

  return (
    <div className="workspace-root">
      <aside className={clsx("workspace-sidebar", collapsed && "is-collapsed")}>
        <div className="sidebar-top">
          <div className="brand-row">
            <img src="/opseeky-logo.svg" alt="OpSeeky" />
            {!collapsed ? <span>{isZh ? "OpSeeky 工作台" : "OpSeeky Desktop"}</span> : null}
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
              title={collapsed ? (isZh ? item.labelZh : item.labelEn) : undefined}
            >
              <item.icon size={16} />
              {!collapsed ? (
                <span className="sidebar-link-body">
                  <span>{isZh ? item.labelZh : item.labelEn}</span>
                  <small>{isZh ? item.descriptionZh : item.descriptionEn}</small>
                </span>
              ) : null}
              {!collapsed && item.badge ? <span className="sidebar-badge">{item.badge}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <NavLink
            to={settingsPath}
            className={({ isActive }) => clsx("sidebar-link", "sidebar-settings-link", isActive && "is-active")}
            title={isZh ? "设置" : "Settings"}
          >
            <Settings2 size={16} />
          </NavLink>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-header">
          <div>
            <p className="workspace-caption">
              <AppWindow size={14} />
              {isZh ? "现代创意工作台" : "Modern Creative Studio"}
            </p>
            <h1>{activeTitle}</h1>
          </div>
          <div className="workspace-header-meta">
            <span>
              <PanelLeftClose size={14} />
              {isZh ? `侧边栏${collapsed ? "已折叠" : "已展开"}` : `Sidebar ${collapsed ? "Collapsed" : "Expanded"}`}
            </span>
            <span title={bootDbPath ?? (isZh ? "数据库路径不可用" : "Database path unavailable")}>
              <Database size={14} />
              {isZh ? "SQLite 就绪" : "SQLite Ready"}
            </span>
          </div>
        </header>
        <section className="workspace-content">{children}</section>
      </main>
    </div>
  );
}
