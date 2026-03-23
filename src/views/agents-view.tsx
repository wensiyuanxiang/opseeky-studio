import { useState, useMemo, useEffect } from "react";
import { Search, MessageCircle, ArrowLeft, Plus, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { expertCategories, getChatExperts, customRoleToPreset } from "../prompts/experts";
import type { ChatExpertPreset, ExpertCategoryKey } from "../prompts/types";
import { useGlobalChat } from "../contexts/global-chat-context";
import { listCustomRoles, createCustomRole, updateCustomRole, deleteCustomRole } from "../lib/storage-api";
import type { CustomRole } from "../types/storage";
import { RoleProfileModal } from "../components/role-profile-modal";
import { CustomRoleModal, type CustomRoleModalPayload } from "../components/custom-role-modal";

type AgentsViewProps = { isZh: boolean };

export function AgentsView({ isZh }: AgentsViewProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ExpertCategoryKey | "all">("all");
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);
  const [expertProfilePayload, setExpertProfilePayload] = useState<{ kind: "expert"; expert: ChatExpertPreset } | null>(null);
  const [customRoleModalPayload, setCustomRoleModalPayload] = useState<CustomRoleModalPayload | null>(null);

  useEffect(() => {
    listCustomRoles().then(setCustomRoles).catch(() => {});
  }, []);

  const customPresets = useMemo(() => customRoles.map(customRoleToPreset), [customRoles]);
  const experts = useMemo(() => getChatExperts(customPresets), [customPresets]);
  const { setOpen, selectRole } = useGlobalChat();

  const handleCustomRoleSave = async (payload: { id?: string; name: string; systemPrompt: string; description: string }) => {
    if (payload.id) {
      const updated = await updateCustomRole({
        id: payload.id,
        name: payload.name,
        systemPrompt: payload.systemPrompt,
        description: payload.description,
      });
      setCustomRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } else {
      const created = await createCustomRole({
        name: payload.name,
        systemPrompt: payload.systemPrompt,
        description: payload.description,
      });
      setCustomRoles((prev) => [created, ...prev]);
    }
  };

  const handleCustomRoleDelete = async (id: string) => {
    await deleteCustomRole(id);
    setCustomRoles((prev) => prev.filter((r) => r.id !== id));
  };

  const filtered = useMemo(() => {
    const customOnly = experts.filter((ex) => ex.source === "custom");
    const builtIn = experts.filter((ex) => ex.source !== "custom");
    let list =
      category === "all"
        ? experts
        : [...customOnly, ...builtIn.filter((ex) => ex.category === category)];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (ex) =>
          ex.titleZh.toLowerCase().includes(q) ||
          ex.titleEn.toLowerCase().includes(q) ||
          ex.descriptionZh.toLowerCase().includes(q) ||
          ex.descriptionEn.toLowerCase().includes(q)
      );
    }
    if (category === "life") {
      list = [...list].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    }
    return list;
  }, [experts, search, category]);

  const handleAsk = (ex: (typeof experts)[0]) => {
    selectRole({
      type: "expert",
      expertKey: ex.key,
      titleZh: ex.titleZh,
      titleEn: ex.titleEn,
    });
    setOpen(true);
    navigate("/chat", { state: { expertKey: ex.key } });
  };

  return (
    <div className="agents-view">
      <div className="agents-view-header">
        <div className="agents-view-header-row">
          <button type="button" className="agents-back-btn" onClick={() => navigate("/chat")}>
            <ArrowLeft size={18} />
            {isZh ? "返回聊天" : "Back to Chat"}
          </button>
        </div>
        <h1>{isZh ? "顾问团" : "Advisors"}</h1>
        <p className="agents-view-subtitle">
          {isZh ? "系统默认与自定义顾问，选择后返回聊天首页并标注当前顾问。可添加、编辑或删除自定义角色。" : "Built-in and custom advisors. Select one to chat. Add, edit or delete custom roles."}
        </p>
      </div>
      <div className="agents-header-actions">
        <button
          type="button"
          className="agents-add-role-btn"
          onClick={() => setCustomRoleModalPayload({ kind: "add" })}
        >
          <Plus size={16} />
          {isZh ? "添加角色" : "Add role"}
        </button>
      </div>
      <div className="agents-search-bar">
        <Search size={18} className="agents-search-icon" />
        <input
          type="text"
          className="agents-search-input"
          placeholder={isZh ? "搜索顾问" : "Search advisors"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="agents-category-row">
        <button
          type="button"
          className={`agents-category-tab ${category === "all" ? "is-active" : ""}`}
          onClick={() => setCategory("all")}
        >
          {isZh ? "全部" : "All"}
        </button>
        {expertCategories.map((cat) => (
          <button
            key={cat.key}
            type="button"
            className={`agents-category-tab ${category === cat.key ? "is-active" : ""}`}
            onClick={() => setCategory(cat.key)}
          >
            {isZh ? cat.titleZh : cat.titleEn}
          </button>
        ))}
      </div>
      {category === "user" ? (
        <p className="agents-category-hint">
          {isZh ? "目标用户角色支持按产品分类与选择，未来可从专家数据库加载。" : "Target user roles can be filtered by product; future: load from expert database."}
        </p>
      ) : null}
      <div className="agents-list">
        {filtered.length === 0 ? (
          <p className="agents-empty">{isZh ? "暂无匹配的顾问" : "No matching advisors"}</p>
        ) : (
          filtered.map((ex) => (
            <div key={ex.key} className={`agents-card ${ex.pinned ? "agents-card--pinned" : ""} ${ex.source === "custom" ? "agents-card--custom" : ""}`}>
              <button
                type="button"
                className="agents-card-avatar"
                onClick={(e) => {
                  e.stopPropagation();
                  if (ex.source === "custom" && ex.customRoleId) {
                    const role = customRoles.find((r) => r.id === ex.customRoleId);
                    if (role) setCustomRoleModalPayload({ kind: "edit", role });
                  } else {
                    setExpertProfilePayload({ kind: "expert", expert: ex });
                  }
                }}
                title={ex.source === "custom" ? (isZh ? "查看/编辑" : "View/Edit") : (isZh ? "查看设定" : "View profile")}
              >
                <span>{ex.titleZh.charAt(0)}</span>
                {ex.source === "custom" && <Pencil size={10} className="agents-card-avatar-edit-icon" />}
              </button>
              <div className="agents-card-body">
                <h3 className="agents-card-title">{isZh ? ex.titleZh : ex.titleEn}</h3>
                <p className="agents-card-desc">{isZh ? ex.descriptionZh : ex.descriptionEn}</p>
                <button
                  type="button"
                  className="agents-card-action"
                  onClick={() => handleAsk(ex)}
                >
                  <MessageCircle size={14} />
                  {isZh ? "去问问" : "Go ask"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
      <RoleProfileModal
        isZh={isZh}
        payload={expertProfilePayload}
        onClose={() => setExpertProfilePayload(null)}
      />
      <CustomRoleModal
        isZh={isZh}
        payload={customRoleModalPayload}
        onClose={() => setCustomRoleModalPayload(null)}
        onSave={handleCustomRoleSave}
        onDelete={handleCustomRoleDelete}
      />
    </div>
  );
}
