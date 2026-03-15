import { FormEvent, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Trash2, Edit3, Save, X, Lightbulb, Zap, ArrowUpRight } from "lucide-react";
import { useGlobalChatOptional } from "../contexts/global-chat-context";

import {
  createIdeaItem,
  deleteIdeaItem,
  listIdeaItems,
  updateIdeaItem,
} from "../lib/storage-api";
import type { IdeaItem } from "../types/storage";

type IdeasViewProps = { isZh: boolean };

export function IdeasView({ isZh }: IdeasViewProps) {
  const navigate = useNavigate();
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");

  const [searchKw, setSearchKw] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTags, setEditTags] = useState("");

  // Create visibility toggle
  const [showCreate, setShowCreate] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listIdeaItems();
      setIdeas(rows);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onWorkspaceUpdated = () => void refresh();
    window.addEventListener("opseeky:workspace-updated", onWorkspaceUpdated);
    return () => window.removeEventListener("opseeky:workspace-updated", onWorkspaceUpdated);
  }, [refresh]);

  useEffect(() => {
    setPageContext?.({
      topic: "ideas_list",
      topicLabelZh: "想法列表",
      topicLabelEn: "Ideas",
      summary: isZh
        ? "用户正在浏览想法列表，可讨论想法整理、快速诊断、机会升级等。"
        : "User is on the ideas list; can discuss idea organization, quick diagnosis, opportunity upgrade.",
      personas: [],
    });
  }, [setPageContext, isZh]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const row = await createIdeaItem({
        title: title.trim(),
        rawDescription: description.trim(),
        tagsJson: tags.trim() ? JSON.stringify(tags.split(",").map(t => t.trim())) : undefined,
      });
      setIdeas([row, ...ideas]);
      setTitle("");
      setDescription("");
      setTags("");
      setShowCreate(false);
    } catch (e) {
      setError(String(e));
    }
  };

  const startEdit = (idea: IdeaItem) => {
    setEditingId(idea.id);
    setEditTitle(idea.title);
    setEditDescription(idea.rawDescription || "");

    let currentTags = "";
    if (idea.tagsJson) {
      try {
        const parsed = JSON.parse(idea.tagsJson);
        if (Array.isArray(parsed)) currentTags = parsed.join(", ");
      } catch (e) { /* ignore */ }
    }
    setEditTags(currentTags);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = async () => {
    if (!editingId || !editTitle.trim()) return;
    try {
      const updated = await updateIdeaItem({
        id: editingId,
        title: editTitle.trim(),
        rawDescription: editDescription.trim(),
        tagsJson: editTags.trim() ? JSON.stringify(editTags.split(",").map(t => t.trim())) : undefined
      });
      setIdeas(curr => curr.map(item => item.id === editingId ? updated : item));
      setEditingId(null);
    } catch (e) {
      setError(String(e));
    }
  };

  const removeIdea = async (id: string) => {
    if (!confirm(isZh ? "确定删除此想法吗？" : "Delete this idea?")) return;
    try {
      await deleteIdeaItem(id);
      setIdeas(curr => curr.filter(i => i.id !== id));
    } catch (e) {
      setError(String(e));
    }
  };

  const filtered = ideas.filter(i => {
    if (!searchKw) return true;
    const kw = searchKw.toLowerCase();
    return i.title.toLowerCase().includes(kw) || i.rawDescription?.toLowerCase().includes(kw) || i.tagsJson?.toLowerCase().includes(kw);
  });

  return (
    <div className="immersive-workspace" style={{ maxWidth: 1000, margin: "0 auto", width: "100%" }}>
      <div className="glass-header" style={{ marginBottom: 32 }}>
        <div>
          <h2><Lightbulb size={24} className="tag-green tag" style={{ padding: 8, borderRadius: 12 }} /> {isZh ? "灵感库" : "Idea Vault"}</h2>
          <p style={{ margin: "4px 0 0 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
            {isZh ? "创建想法后可进行快速诊断，由 AI 结合流程分析并生成报告。" : "Create ideas and run quick diagnosis; AI analyzes and generates a report."}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-wrap">
            <Search size={16} />
            <input
              placeholder={isZh ? "搜索想法..." : "Search ideas..."}
              value={searchKw}
              onChange={e => setSearchKw(e.target.value)}
              style={{ width: 260 }}
            />
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => navigate("/analysis/quick")}
          >
            <Zap size={16} />
            {isZh ? "快速诊断" : "Quick Diagnosis"}
          </button>

          <button className="btn btn-primary" onClick={() => setShowCreate(!showCreate)}>
            {showCreate ? <X size={16} /> : <Plus size={16} />}
            {isZh ? (showCreate ? "取消" : "记录新想法") : (showCreate ? "Cancel" : "New Idea")}
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="panel" style={{ marginBottom: 32 }}>
          <div className="form-header-group">
            <h3>{isZh ? "快速记录想法" : "Quick Idea Capture"}</h3>
            <p>{isZh ? "用一两句话描述你的想法，或者按「想法描述、目标用户、核心问题」三要素来写。" : "Describe your idea in one or two sentences."}</p>
          </div>

          <form className="form-group" onSubmit={handleCreate}>
            <div className="form-group">
              <label>
                <span className="form-control-label">{isZh ? "想法标题" : "Idea Title"} <span className="required-star">*</span></span>
                <input
                  placeholder={isZh ? "例如：轻量级开发者看板工具" : "e.g. Lightweight Kanban for Devs"}
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  style={{ fontSize: "1.05rem", fontWeight: 500 }}
                />
              </label>
            </div>

            <div className="form-group" style={{ marginTop: 8 }}>
              <label>
                <span className="form-control-label">{isZh ? "想法详情" : "Idea Details"}</span>
                <span className="form-control-hint">{isZh ? "不用担心写得不专业，记录下你的灵感即可。" : "Don't worry about being professional, just jot down your thoughts."}</span>
                <textarea
                  placeholder={isZh ? "一句话描述你想做什么..." : "A quick description of what you want to build..."}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={4}
                />
              </label>
            </div>

            <div className="example-box">
              <div className="example-box-title">
                {isZh ? "参考示例：高分想法的三要素" : "Example: Three elements of a good idea"}
                <button type="button" className="btn btn-secondary" style={{ padding: "4px 8px", fontSize: "0.75rem" }} onClick={() => {
                  setTitle(isZh ? "轻量级开发者复盘看板" : "Lightweight Dev Kanban");
                  setDescription(isZh
                    ? "【想法描述】为独立开发者做一款轻量看板+里程碑工具，支持多项目切换、每周复盘提醒。\n【目标用户】已有 1~3 个在推进中的 side project，习惯用 Notion/飞书但觉得重的开发者。\n【核心问题】经常忘记某个项目进展到哪，缺少一个「只关心进度不写长文档」的入口。"
                    : "[Idea] A lightweight kanban + milestone tool for indie devs with multi-project support.\n[Target User] Devs with 1-3 side projects who find Notion too heavy.\n[Problem] Forgetting project status and needing a no-fluff progress tracker.");
                }}>
                  {isZh ? "填入示例" : "Fill Example"}
                </button>
              </div>
              <p><strong>{isZh ? "【想法描述】" : "[Idea] "}</strong>{isZh ? "为独立开发者做一款轻量看板..." : "A lightweight kanban..."}</p>
              <p><strong>{isZh ? "【目标用户】" : "[Target User] "}</strong>{isZh ? "已有推进中项目，觉得 Notion 重的开发者。" : "Devs who find Notion heavy."}</p>
              <p><strong>{isZh ? "【核心问题】" : "[Problem] "}</strong>{isZh ? "经常忘记进度，缺少只看进度的入口。" : "Forget progress, need a clean view."}</p>
            </div>

            <div className="form-group" style={{ marginTop: 16 }}>
              <label>
                <span className="form-control-label">{isZh ? "标签" : "Tags"}</span>
                <input
                  placeholder={isZh ? "如：SaaS，工具，AI (逗号分隔)" : "e.g. SaaS, Tool, AI (comma separated)"}
                  value={tags}
                  onChange={e => setTags(e.target.value)}
                />
              </label>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 24, gap: 12 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>
                {isZh ? "取消" : "Cancel"}
              </button>
              <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
                <Plus size={16} /> {isZh ? "保存到库" : "Save Idea"}
              </button>
            </div>
          </form>
        </div>
      )}

      {error && <div className="error-text" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card-grid">
        {filtered.map(idea => (
          <div key={idea.id} className="card">
            {editingId === idea.id ? (
              <div className="form-group">
                <input value={editTitle} onChange={e => setEditTitle(e.target.value)} />
                <textarea value={editDescription} onChange={e => setEditDescription(e.target.value)} />
                <input value={editTags} onChange={e => setEditTags(e.target.value)} />
                <div className="card-actions" style={{ marginTop: 8 }}>
                  <button className="btn btn-primary" onClick={saveEdit}><Save size={14} /> {isZh ? "保存" : "Save"}</button>
                  <button className="btn btn-secondary" onClick={cancelEdit}><X size={14} /> {isZh ? "取消" : "Cancel"}</button>
                </div>
              </div>
            ) : (
              <>
                <div className="card-head">
                  <h3>{idea.title}</h3>
                  <div className="card-actions">
                    <button className="icon-btn" onClick={() => startEdit(idea)}><Edit3 size={14} /></button>
                    <button className="icon-btn danger" onClick={() => removeIdea(idea.id)}><Trash2 size={14} /></button>
                  </div>
                </div>
                {idea.rawDescription && <p className="card-body">{idea.rawDescription}</p>}
                <div className="card-foot">
                  <span>{new Date(idea.updatedAt).toLocaleDateString()}</span>
                  {idea.tagsJson && (
                    <div className="card-actions">
                      {(() => {
                        try {
                          const tags = JSON.parse(idea.tagsJson);
                          if (Array.isArray(tags)) return tags.slice(0, 3).map((t: string) => <span key={t} className="tag tag-gray">{t}</span>);
                        } catch (e) { return null; }
                        return null;
                      })()}
                    </div>
                  )}
                </div>
                <div className="card-actions" style={{ marginTop: 8, justifyContent: "flex-start" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: "0.85rem", padding: "6px 10px" }}
                    onClick={() => {
                      const prefill = [idea.title, idea.rawDescription].filter(Boolean).join("\n\n");
                      navigate(prefill ? `/analysis/quick?prefill=${encodeURIComponent(prefill)}` : "/analysis/quick");
                    }}
                  >
                    <Zap size={14} />
                    {isZh ? "用此想法快速诊断" : "Quick diagnose this"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: "0.85rem", padding: "6px 10px" }}
                    onClick={() => navigate(`/opportunities?sourceIdeaId=${encodeURIComponent(idea.id)}&title=${encodeURIComponent(idea.title)}&description=${encodeURIComponent(idea.rawDescription || "")}`)}
                  >
                    <ArrowUpRight size={14} />
                    {isZh ? "升级为机会" : "Promote to opportunity"}
                  </button>
                </div>
              </>
            )}
          </div>
        ))}

        {filtered.length === 0 && !loading && !showCreate && (
          <div className="empty-list" style={{ gridColumn: "1 / -1", padding: 60 }}>
            {isZh ? "目前还没有符合条件的想法。点击右上角即可开始创作。" : "No ideas match your criteria. Click 'New Idea' to start."}
          </div>
        )}
      </div>
    </div>
  );
}
