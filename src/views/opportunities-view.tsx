import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
  createOpportunitySession,
  deleteOpportunitySession,
  listOpportunitySessions,
  updateOpportunitySession,
} from "../lib/storage-api";
import type { OpportunitySession } from "../types/storage";

type OpportunitiesViewProps = {
  isZh: boolean;
};

function formatDate(input: string, isZh: boolean) {
  return new Date(input).toLocaleString(isZh ? "zh-CN" : "en-US", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OpportunitiesView({ isZh }: OpportunitiesViewProps) {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<OpportunitySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [listQuery, setListQuery] = useState("");
  const [boardQuery, setBoardQuery] = useState("");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetUser, setTargetUser] = useState("");
  const [problem, setProblem] = useState("");

  const sortedSessions = useMemo(
    () =>
      [...sessions].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      ),
    [sessions],
  );

  const selectedSession = useMemo(
    () => sortedSessions.find((item) => item.id === selectedSessionId) ?? null,
    [sortedSessions, selectedSessionId],
  );

  const listItems = useMemo(() => {
    const query = listQuery.trim().toLowerCase();
    return sortedSessions.filter((item) => {
      if (query.length === 0) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.rawDescription.toLowerCase().includes(query) ||
        item.rawTargetUser.toLowerCase().includes(query) ||
        item.rawProblem.toLowerCase().includes(query)
      );
    });
  }, [sortedSessions, listQuery]);

  const boardItems = useMemo(() => {
    const query = boardQuery.trim().toLowerCase();
    return sortedSessions.filter((item) => {
      const phaseMatch = phaseFilter === "all" || item.phase === phaseFilter;
      const queryMatch =
        query.length === 0 ||
        item.title.toLowerCase().includes(query) ||
        item.rawDescription.toLowerCase().includes(query) ||
        item.rawTargetUser.toLowerCase().includes(query) ||
        item.rawProblem.toLowerCase().includes(query);
      return phaseMatch && queryMatch;
    });
  }, [sortedSessions, boardQuery, phaseFilter]);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listOpportunitySessions();
      setSessions(rows);
      setSelectedSessionId((current) => {
        if (rows.length === 0) return null;
        if (current && rows.some((item) => item.id === current)) return current;
        return rows[0].id;
      });
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (sortedSessions.length === 0) {
      if (selectedSessionId != null) {
        setSelectedSessionId(null);
      }
      return;
    }
    if (!selectedSessionId || !sortedSessions.some((item) => item.id === selectedSessionId)) {
      setSelectedSessionId(sortedSessions[0].id);
    }
  }, [sortedSessions, selectedSessionId]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createOpportunitySession({
        title: title.trim(),
        rawDescription: description.trim(),
        rawTargetUser: targetUser.trim(),
        rawProblem: problem.trim(),
      });
      setSessions((current) => [created, ...current]);
      setSelectedSessionId(created.id);
      setTitle("");
      setDescription("");
      setTargetUser("");
      setProblem("");
      setIsCreateOpen(false);
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setCreating(false);
    }
  };

  const startEditing = (item: OpportunitySession) => {
    setEditingId(item.id);
    setEditingTitle(item.title);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingTitle("");
  };

  const saveTitle = async (id: string) => {
    if (!editingTitle.trim()) return;
    setError(null);
    try {
      const updated = await updateOpportunitySession({ id, title: editingTitle.trim() });
      setSessions((current) => current.map((item) => (item.id === id ? updated : item)));
      setEditingId(null);
      setEditingTitle("");
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await deleteOpportunitySession(id);
      setSessions((current) => current.filter((item) => item.id !== id));
      setSelectedSessionId((current) => (current === id ? null : current));
      if (editingId === id) {
        cancelEditing();
      }
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const openDeepAnalysis = (item?: OpportunitySession) => {
    const selected = item ?? selectedSession;
    if (!selected) {
      navigate("/analysis/deep");
      return;
    }
    navigate(`/analysis/deep?sessionId=${selected.id}`);
  };

  return (
    <div className="workspace-stack">
      <section className="collection-shell">
        <aside className="panel collection-sidebar collection-sidebar-management">
          <header className="collection-sidebar-head">
            <div>
              <h2>{isZh ? "机会列表" : "Opportunity List"}</h2>
              <p>{isZh ? `${sessions.length} 条机会记录` : `${sessions.length} saved opportunities`}</p>
            </div>
          </header>

          <label className="search-box">
            <Search size={14} />
            <input
              value={listQuery}
              onChange={(event) => setListQuery(event.target.value)}
              placeholder={isZh ? "检索标题、用户、问题" : "Search title, user, problem"}
            />
          </label>

          <button
            type="button"
            className="collection-ghost-button"
            onClick={() => setIsCreateOpen((current) => !current)}
          >
            <Plus size={16} />
            {isZh ? "新增机会" : "New Opportunity"}
          </button>

          <div className="collection-list management-list">
            {listItems.length > 0 ? (
              listItems.map((item) => {
                const active = selectedSessionId === item.id;
                const isEditing = editingId === item.id;
                return (
                  <div key={item.id} className={`collection-list-row ${active ? "active" : ""}`}>
                    <button
                      type="button"
                      className="collection-list-main"
                      onClick={() => setSelectedSessionId(item.id)}
                    >
                      {isEditing ? (
                        <input
                          value={editingTitle}
                          onChange={(event) => setEditingTitle(event.target.value)}
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void saveTitle(item.id);
                            }
                            if (event.key === "Escape") {
                              event.preventDefault();
                              cancelEditing();
                            }
                          }}
                          autoFocus
                        />
                      ) : (
                        <strong>{item.title}</strong>
                      )}
                      <span>
                        {item.phase.toUpperCase()}
                        {item.scoreOverall != null ? ` · ${item.scoreOverall}/10` : ""}
                      </span>
                    </button>
                    <div className="collection-list-actions">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => void saveTitle(item.id)}
                            title={isZh ? "保存标题" : "Save title"}
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={cancelEditing}
                            title={isZh ? "取消" : "Cancel"}
                          >
                            <X size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => startEditing(item)}
                            title={isZh ? "编辑标题" : "Edit title"}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="icon-button danger"
                            onClick={() => void remove(item.id)}
                            title={isZh ? "删除机会" : "Delete opportunity"}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="empty-state small">
                <p>{isZh ? "还没有匹配到机会。" : "No opportunities matched your search."}</p>
              </div>
            )}
          </div>
        </aside>

        <div className="collection-main">
          <section className="panel collection-hero opportunities-hero">
            <div>
              <p className="collection-kicker">
                <Target size={14} />
                {isZh ? "机会画布" : "Opportunity Canvas"}
              </p>
              <h2>{isZh ? "机会卡片墙" : "Opportunity Cards"}</h2>
              <p>
                {isZh
                  ? "左侧是机会列表管理，右侧用于检索和浏览卡片。需要深入推进时，再打开 12 步深入分析。"
                  : "Manage the opportunity list on the left, browse searchable cards on the right, and open the 12-step deep analysis when you want to push one forward."}
              </p>
            </div>
            <div className="hero-actions">
              <button
                type="button"
                className="collection-ghost-button"
                onClick={() => setIsCreateOpen((current) => !current)}
              >
                <Plus size={16} />
                {isZh ? "新增机会" : "New Opportunity"}
              </button>
              <button
                type="button"
                className="primary collection-entry-button"
                onClick={() => openDeepAnalysis()}
                disabled={!selectedSession}
              >
                <ArrowRight size={16} />
                {isZh ? "打开深入分析" : "Open Deep Analysis"}
              </button>
            </div>
          </section>

          {isCreateOpen ? (
            <section className="panel">
              <header className="panel-header">
                <h2>{isZh ? "新增机会" : "Create Opportunity"}</h2>
                <p>
                  {isZh
                    ? "这里用于补充目标用户和核心问题，方便后续进入 12 步分析。"
                    : "Capture user, problem, and framing here before entering the 12-step analysis."}
                </p>
              </header>
              <form className="inline-form collection-form-grid" onSubmit={create}>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={isZh ? "机会标题" : "Opportunity title"}
                />
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  placeholder={isZh ? "机会描述" : "Opportunity description"}
                />
                <input
                  value={targetUser}
                  onChange={(event) => setTargetUser(event.target.value)}
                  placeholder={isZh ? "目标用户" : "Target user"}
                />
                <input
                  value={problem}
                  onChange={(event) => setProblem(event.target.value)}
                  placeholder={isZh ? "核心问题" : "Core problem"}
                />
                <div className="form-actions">
                  <button type="submit" className="primary" disabled={creating || !title.trim()}>
                    <Plus size={16} />
                    {creating
                      ? isZh
                        ? "保存中"
                        : "Saving"
                      : isZh
                        ? "保存机会"
                        : "Save Opportunity"}
                  </button>
                  <button type="button" onClick={() => setIsCreateOpen(false)}>
                    {isZh ? "收起" : "Close"}
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          <section className="panel">
            <div className="collection-toolbar">
              <label className="search-box">
                <Search size={14} />
                <input
                  value={boardQuery}
                  onChange={(event) => setBoardQuery(event.target.value)}
                  placeholder={
                    isZh
                      ? "检索机会标题、描述、用户、问题"
                      : "Search title, description, user, problem"
                  }
                />
              </label>
              <div className="collection-toolbar-meta">
                <span>
                  {loading
                    ? isZh
                      ? "加载中..."
                      : "Loading..."
                    : isZh
                      ? "按最近更新时间排序"
                      : "Sorted by latest update"}
                </span>
              </div>
            </div>

            <div className="category-filter">
              <button
                type="button"
                className={phaseFilter === "all" ? "active" : ""}
                onClick={() => setPhaseFilter("all")}
              >
                {isZh ? "全部" : "All"} ({sessions.length})
              </button>
              {["phase1", "phase2", "phase3"].map((phase) => (
                <button
                  type="button"
                  key={phase}
                  className={phaseFilter === phase ? "active" : ""}
                  onClick={() => setPhaseFilter(phase)}
                >
                  {phase.toUpperCase()} ({sessions.filter((item) => item.phase === phase).length})
                </button>
              ))}
            </div>

            <div className="card-grid opportunity-grid">
              {boardItems.length > 0 ? (
                boardItems.map((item) => (
                  <article
                    key={item.id}
                    className={`workspace-card opportunity-card ${selectedSessionId === item.id ? "is-selected" : ""}`}
                    onClick={() => setSelectedSessionId(item.id)}
                  >
                    <div className="workspace-card-head">
                      <h3>{item.title}</h3>
                      <span className="small-tag">{item.phase.toUpperCase()}</span>
                    </div>
                    <p className="workspace-card-body">
                      {item.rawDescription ||
                        (isZh
                          ? "这个机会还没有补充更多描述。"
                          : "This opportunity does not have additional context yet.")}
                    </p>
                    <div className="opportunity-meta">
                      <span>
                        {isZh ? "目标用户" : "Target user"}:{" "}
                        {item.rawTargetUser || (isZh ? "未填写" : "Not set")}
                      </span>
                      <span>
                        {isZh ? "核心问题" : "Core problem"}:{" "}
                        {item.rawProblem || (isZh ? "未填写" : "Not set")}
                      </span>
                      <span>
                        {isZh ? "更新时间" : "Updated"}: {formatDate(item.updatedAt, isZh)}
                      </span>
                    </div>
                    <div className="workspace-card-foot">
                      <span>
                        {item.scoreOverall != null
                          ? isZh
                            ? `综合分 ${item.scoreOverall}/10`
                            : `Score ${item.scoreOverall}/10`
                          : isZh
                            ? "尚未评分"
                            : "Not scored"}
                      </span>
                      <div className="card-actions">
                        <button type="button" onClick={() => openDeepAnalysis(item)}>
                          <ArrowRight size={14} />
                          {isZh ? "分析" : "Analyze"}
                        </button>
                        <button type="button" onClick={() => startEditing(item)}>
                          <Pencil size={14} />
                          {isZh ? "改标题" : "Rename"}
                        </button>
                        <button type="button" onClick={() => void remove(item.id)}>
                          <Trash2 size={14} />
                          {isZh ? "删除" : "Delete"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <article className="workspace-card empty-card">
                  <Target size={20} />
                  <h3>{isZh ? "没有匹配的机会卡片" : "No matching opportunity cards"}</h3>
                  <p>
                    {isZh
                      ? "换个检索词，或者把值得推进的想法升级成机会。"
                      : "Try another search term or upgrade a stronger idea into an opportunity."}
                  </p>
                </article>
              )}
            </div>
          </section>

          {error ? <p className="error-text">{error}</p> : null}
        </div>
      </section>
    </div>
  );
}
