import { useEffect } from "react";
import { X } from "lucide-react";

type PersonalCenterSidebarProps = { isZh: boolean; currentPath: string; onClose: () => void };

function getContextLabel(path: string, isZh: boolean): string {
  if (path === "/chat" || path.startsWith("/chat")) return isZh ? "对话" : "Chat";
  if (path === "/ideas") return isZh ? "想法" : "Ideas";
  if (path === "/opportunities" || path.startsWith("/opportunities")) return isZh ? "机会" : "Opportunities";
  if (path === "/projects" || path.startsWith("/projects")) return isZh ? "项目" : "Projects";
  if (path === "/products" || path.startsWith("/products")) return isZh ? "产品" : "Products";
  return isZh ? "当前上下文" : "Context";
}

export function PersonalCenterSidebar({ isZh, currentPath, onClose }: PersonalCenterSidebarProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const contextLabel = getContextLabel(currentPath, isZh);

  return (
    <div className="personal-center-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={isZh ? "个人中心" : "Personal center"}>
      <div className="personal-center-sidebar" onClick={(e) => e.stopPropagation()}>
        <div className="personal-center-header">
          <h2>{isZh ? "个人中心" : "Personal Center"}</h2>
          <button type="button" className="personal-center-close" onClick={onClose} aria-label={isZh ? "关闭" : "Close"}>
            <X size={18} />
          </button>
        </div>
        <div className="personal-center-body">
          <section className="personal-center-section">
            <h3>{contextLabel}</h3>
            <p className="personal-center-hint">
              {isZh
                ? "针对当前页面（聊天、创意、想法、项目、产品）的定制化配置将在此展示。"
                : "Context-specific settings for chat, ideas, opportunities, projects, or products will appear here."}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
