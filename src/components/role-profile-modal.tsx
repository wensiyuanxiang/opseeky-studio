import { useEffect } from "react";
import { X } from "lucide-react";
import type { ChatExpertPreset } from "../prompts/types";
import type { PersonaInfo } from "../lib/persona-chat";

export type RoleProfileModalPayload =
  | { kind: "expert"; expert: ChatExpertPreset }
  | { kind: "persona"; persona: PersonaInfo }
  | { kind: "advisor"; descriptionZh: string; descriptionEn: string };

type RoleProfileModalProps = {
  isZh: boolean;
  payload: RoleProfileModalPayload | null;
  loading?: boolean;
  onClose: () => void;
};

export function RoleProfileModal({ isZh, payload, loading, onClose }: RoleProfileModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const visible = payload !== null || loading;
  if (!visible) return null;

  return (
    <div className="role-profile-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={isZh ? "角色设定" : "Role profile"}>
      <div className="role-profile-modal" onClick={(e) => e.stopPropagation()}>
        <div className="role-profile-header">
          <h2 className="role-profile-title">
            {loading ? (isZh ? "加载中…" : "Loading…") : payload && (
              <>
                {payload.kind === "expert" && (isZh ? payload.expert.titleZh : payload.expert.titleEn)}
                {payload.kind === "persona" && payload.persona.name}
                {payload.kind === "advisor" && (isZh ? "AI 顾问" : "AI Advisor")}
              </>
            )}
          </h2>
          <button type="button" className="role-profile-close" onClick={onClose} aria-label={isZh ? "关闭" : "Close"}>
            <X size={18} />
          </button>
        </div>
        <div className="role-profile-body">
          {loading && (
            <p className="role-profile-desc">{isZh ? "正在加载设定信息…" : "Loading profile…"}</p>
          )}
          {!loading && payload && (
          <>
          {payload.kind === "expert" && (
            <>
              <p className="role-profile-desc">{isZh ? payload.expert.descriptionZh : payload.expert.descriptionEn}</p>
              <div className="role-profile-section">
                <span className="role-profile-label">{isZh ? "系统设定（对话时使用的指令）" : "System prompt (used when chatting)"}</span>
                <pre className="role-profile-system">{isZh ? payload.expert.systemZh : payload.expert.systemEn}</pre>
              </div>
            </>
          )}
          {payload.kind === "persona" && (
            <>
              <p className="role-profile-meta">
                {payload.persona.occupation}
                {payload.persona.type === "investor" && (isZh ? " · 投资人" : " · Investor")}
                {payload.persona.type !== "investor" && (isZh ? " · 用户" : " · User")}
              </p>
              {payload.persona.background && (
                <div className="role-profile-section">
                  <span className="role-profile-label">{isZh ? "背景" : "Background"}</span>
                  <p className="role-profile-value">{payload.persona.background}</p>
                </div>
              )}
              {payload.persona.painPoint && (
                <div className="role-profile-section">
                  <span className="role-profile-label">{isZh ? "痛点" : "Pain points"}</span>
                  <p className="role-profile-value">{payload.persona.painPoint}</p>
                </div>
              )}
              {payload.persona.concerns && (
                <div className="role-profile-section">
                  <span className="role-profile-label">{isZh ? "顾虑" : "Concerns"}</span>
                  <p className="role-profile-value">{payload.persona.concerns}</p>
                </div>
              )}
              {(payload.persona.location || payload.persona.incomeRange) && (
                <div className="role-profile-section">
                  <span className="role-profile-label">{isZh ? "其他" : "Other"}</span>
                  <p className="role-profile-value">
                    {[payload.persona.location, payload.persona.incomeRange].filter(Boolean).join(" · ")}
                  </p>
                </div>
              )}
            </>
          )}
          {payload.kind === "advisor" && (
            <p className="role-profile-desc">{isZh ? payload.descriptionZh : payload.descriptionEn}</p>
          )}
          </>
          )}
        </div>
      </div>
    </div>
  );
}
