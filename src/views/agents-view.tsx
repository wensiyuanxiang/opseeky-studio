import { useState, useMemo } from "react";
import { Search, MessageCircle, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { expertCategories, getChatExperts } from "../prompts/experts";
import type { ExpertCategoryKey } from "../prompts/types";
import { useGlobalChat } from "../contexts/global-chat-context";

type AgentsViewProps = { isZh: boolean };

export function AgentsView({ isZh }: AgentsViewProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ExpertCategoryKey | "all">("all");
  const experts = useMemo(() => getChatExperts(), []);
  const { setOpen, selectRole } = useGlobalChat();

  const filtered = useMemo(() => {
    let list = category === "all" ? experts : experts.filter((ex) => ex.category === category);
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
          {isZh ? "系统默认顾问，选择后返回聊天首页并标注当前顾问。" : "System default advisors. Select one to return to chat with that advisor."}
        </p>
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
            <div key={ex.key} className={`agents-card ${ex.pinned ? "agents-card--pinned" : ""}`}>
              <div className="agents-card-avatar">
                <span>{ex.titleZh.charAt(0)}</span>
              </div>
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
    </div>
  );
}
