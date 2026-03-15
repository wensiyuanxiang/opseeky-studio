import { PropsWithChildren, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Settings2, Bot, Bell, User, X } from "lucide-react";
import { NavLink, Link, useLocation } from "react-router-dom";
import clsx from "clsx";

import { GlobalChatFab } from "./global-chat-fab";
import { settingsPath, workspaceNavItems } from "../data/workspace-nav";
import { MessageCenterPanel } from "./message-center-panel";
import { PersonalCenterSidebar } from "./personal-center-sidebar";

type WorkspaceLayoutProps = PropsWithChildren<{
  isZh: boolean;
}>;

export function WorkspaceLayout({ isZh, children }: WorkspaceLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [messageCenterOpen, setMessageCenterOpen] = useState(false);
  const [personalCenterOpen, setPersonalCenterOpen] = useState(false);
  const location = useLocation();

  const activeTitle = useMemo(() => {
    const active = workspaceNavItems.find((item) => item.path === location.pathname);
    if (active) return isZh ? active.labelZh : active.labelEn;
    if (location.pathname === "/agents") return isZh ? "顾问团" : "Advisors";
    if (location.pathname.startsWith("/chat")) return isZh ? "首页" : "Chat";
    if (location.pathname.startsWith("/analysis/quick")) return isZh ? "想法 · 快速诊断" : "Idea · Quick Diagnosis";
    if (location.pathname.startsWith("/opportunities/") && location.pathname !== "/opportunities") return isZh ? "机会 · 深度分析" : "Opportunity · Deep Analysis";
    if (location.pathname.startsWith("/projects/") && location.pathname !== "/projects") return isZh ? "项目 · MVP 工作台" : "Project · MVP Workspace";
    if (location.pathname.startsWith("/products/") && location.pathname !== "/products") return isZh ? "产品 · 生命周期" : "Product · Lifecycle";
    if (location.pathname === settingsPath) return isZh ? "模型设置中心" : "Model Center";
    return isZh ? "工作台" : "Workspace";
  }, [isZh, location.pathname]);

  const isImmersiveDetail = /^\/opportunities\/[^/]+(\/.*)?$/.test(location.pathname)
    || /^\/projects\/[^/]+$/.test(location.pathname)
    || /^\/products\/[^/]+$/.test(location.pathname);
  const hideMainHeader = isImmersiveDetail;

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
              end={item.path !== "/opportunities"}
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
        {!hideMainHeader && (
          <header className="workspace-header workspace-header-compact workspace-header-with-actions">
            <div>
              <h1>{activeTitle}</h1>
            </div>
            <div className="workspace-header-actions">
              <Link
                to="/agents"
                className="workspace-header-action-btn"
                title={isZh ? "顾问团" : "Advisors"}
              >
                <Bot size={18} />
                <span>{isZh ? "顾问团" : "Advisors"}</span>
              </Link>
              <button
                type="button"
                className="workspace-header-action-btn"
                onClick={() => setMessageCenterOpen((v) => !v)}
                title={isZh ? "消息中心" : "Messages"}
                aria-expanded={messageCenterOpen}
              >
                <Bell size={18} />
                <span>{isZh ? "消息" : "Messages"}</span>
              </button>
              <button
                type="button"
                className="workspace-header-action-btn workspace-header-action-avatar"
                onClick={() => setPersonalCenterOpen((v) => !v)}
                title={isZh ? "个人中心" : "Personal Center"}
                aria-expanded={personalCenterOpen}
              >
                <User size={18} />
              </button>
            </div>
          </header>
        )}
        <section
          className={clsx(
            "workspace-content",
            hideMainHeader && "workspace-content-no-header",
            location.pathname === "/chat" && "workspace-content--chat-home"
          )}
        >
          {children}
        </section>
      </main>
      {messageCenterOpen && (
        <MessageCenterPanel isZh={isZh} onClose={() => setMessageCenterOpen(false)} />
      )}
      {personalCenterOpen && (
        <PersonalCenterSidebar
          isZh={isZh}
          currentPath={location.pathname}
          onClose={() => setPersonalCenterOpen(false)}
        />
      )}
      <GlobalChatFab isZh={isZh} />
    </div>
  );
}
