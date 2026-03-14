import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Lightbulb,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
  createIdeaItem,
  deleteIdeaItem,
  listIdeaItems,
  updateIdeaItem,
} from "../lib/storage-api";
import type { IdeaItem } from "../types/storage";

type IdeasViewProps = {
  isZh: boolean;
};

function parseTags(tagsJson: string): string[] {
  try {
    const parsed = JSON.parse(tagsJson) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => String(item).trim())
        .filter(Boolean)
        .filter((value, index, array) => array.indexOf(value) === index);
    }
  } catch {
    // ignore parse failure
  }
  return [];
}

function toTagsJson(tags: string[]) {
  return JSON.stringify(tags);
}

function formatDate(input: string, isZh: boolean) {
  return new Date(input).toLocaleString(isZh ? "zh-CN" : "en-US", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function IdeasView({ isZh }: IdeasViewProps) {
  const navigate = useNavigate();
  const [items, setItems] = useState<IdeaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [listQuery, setListQuery] = useState("");
  const [boardQuery, setBoardQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagsInput, setTagsInput] = useState("");

  const itemsWithTags = useMemo(
    () =>
      items
        .map((item) => ({
          ...item,
          tags: parseTags(item.tagsJson),
        }))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [items],
  );

  const categories = useMemo(() => {
    const counter = new Map<string, number>();
    itemsWithTags.forEach((item) => {
      item.tags.forEach((tag) => {
        counter.set(tag, (counter.get(tag) ?? 0) + 1);
      });
    });
    return Array.from(counter.entries()).sort((a, b) => b[1] - a[1]);
  }, [itemsWithTags]);

  const selectedIdea = useMemo(
    () => itemsWithTags.find((item) => item.id === selectedIdeaId) ?? null,
    [itemsWithTags, selectedIdeaId],
  );

  const listItems = useMemo(() => {
    const query = listQuery.trim().toLowerCase();
    return itemsWithTags.filter((item) => {
      if (query.length === 0) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.rawDescription.toLowerCase().includes(query) ||
        item.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    });
  }, [itemsWithTags, listQuery]);

  const boardItems = useMemo(() => {
    const query = boardQuery.trim().toLowerCase();
    return itemsWithTags.filter((item) => {
      const matchesCategory =
        selectedCategory === "all" || item.tags.includes(selectedCategory);
      const matchesQuery =
        query.length === 0 ||
        item.title.toLowerCase().includes(query) ||
        item.rawDescription.toLowerCase().includes(query) ||
        item.tags.some((tag) => tag.toLowerCase().includes(query));
      return matchesCategory && matchesQuery;
    });
  }, [itemsWithTags, boardQuery, selectedCategory]);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listIdeaItems();
      setItems(rows);
      setSelectedIdeaId((current) => {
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
    if (itemsWithTags.length === 0) {
      if (selectedIdeaId != null) {
        setSelectedIdeaId(null);
      }
      return;
    }
    if (!selectedIdeaId || !itemsWithTags.some((item) => item.id === selectedIdeaId)) {
      setSelectedIdeaId(itemsWithTags[0].id);
    }
  }, [itemsWithTags, selectedIdeaId]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createIdeaItem({
        title: title.trim(),
        rawDescription: description.trim(),
        tagsJson: toTagsJson(
          tagsInput
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        ),
      });
      setItems((current) => [created, ...current]);
      setSelectedIdeaId(created.id);
      setTitle("");
      setDescription("");
      setTagsInput("");
      setIsCreateOpen(false);
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setCreating(false);
    }
  };

  const startEditing = (item: IdeaItem) => {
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
      const updated = await updateIdeaItem({ id, title: editingTitle.trim() });
      setItems((current) => current.map((item) => (item.id === id ? updated : item)));
      setEditingId(null);
      setEditingTitle("");
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await deleteIdeaItem(id);
      setItems((current) => current.filter((item) => item.id !== id));
      setSelectedIdeaId((current) => (current === id ? null : current));
      if (editingId === id) {
        cancelEditing();
      }
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const openQuickDiagnosis = (item?: { title: string; rawDescription: string }) => {
    const selected = item ?? selectedIdea;
    if (!selected) {
      navigate("/analysis/quick");
      return;
    }
    const prefill = [selected.title, selected.rawDescription].filter(Boolean).join("\n");
    navigate(`/analysis/quick?prefill=${encodeURIComponent(prefill)}`);
  };

  return (
    <div className="workspace-stack">
      <section className="collection-shell">
        <aside className="panel collection-sidebar collection-sidebar-management">
          <header className="collection-sidebar-head">
            <div>
              <h2>{isZh ? "想法列表" : "Idea List"}</h2>
              <p>{isZh ? `${items.length} 条想法记录` : `${items.length} saved ideas`}</p>
            </div>
          </header>

          <label className="search-box">
            <Search size={14} />
            <input
              value={listQuery}
              onChange={(event) => setListQuery(event.target.value)}
              placeholder={isZh ? "检索标题、描述、标签" : "Search title, description, tags"}
            />
          </label>

          <button
            type="button"
            className="collection-ghost-button"
            onClick={() => setIsCreateOpen((current) => !current)}
          >
            <Plus size={16} />
            {isZh ? "新增想法" : "New Idea"}
          </button>

          <div className="collection-list management-list">
            {listItems.length > 0 ? (
              listItems.map((item) => {
                const active = selectedIdeaId === item.id;
                const isEditing = editingId === item.id;
                return (
                  <div key={item.id} className={`collection-list-row ${active ? "active" : ""}`}>
                    <button
                      type="button"
                      className="collection-list-main"
                      onClick={() => setSelectedIdeaId(item.id)}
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
                      <span>{formatDate(item.updatedAt, isZh)}</span>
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
                            title={isZh ? "删除想法" : "Delete idea"}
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
                <p>{isZh ? "还没有匹配到想法。" : "No ideas matched your search."}</p>
              </div>
            )}
          </div>
        </aside>

        <div className="collection-main">
          <section className="panel collection-hero ideas-hero">
            <div>
              <p className="collection-kicker">
                <Sparkles size={14} />
                {isZh ? "灵感花园" : "Idea Garden"}
              </p>
              <h2>{isZh ? "想法卡片墙" : "Idea Cards"}</h2>
              <p>
                {isZh
                  ? "左侧专注管理标题与列表，右侧按时间浏览想法卡片。确定某条值得推进时，再进入 3 步快速诊断。"
                  : "Manage the list on the left, browse idea cards on the right, and enter the 3-step diagnosis only when an idea is worth exploring."}
              </p>
            </div>
            <div className="hero-actions">
              <button
                type="button"
                className="collection-ghost-button"
                onClick={() => setIsCreateOpen((current) => !current)}
              >
                <Plus size={16} />
                {isZh ? "新增想法" : "New Idea"}
              </button>
              <button
                type="button"
                className="primary collection-entry-button"
                onClick={() => openQuickDiagnosis()}
                disabled={!selectedIdea}
              >
                <ArrowRight size={16} />
                {isZh ? "打开快速诊断" : "Open Quick Diagnosis"}
              </button>
            </div>
          </section>

          {isCreateOpen ? (
            <section className="panel">
              <header className="panel-header">
                <h2>{isZh ? "记录一个新想法" : "Capture a New Idea"}</h2>
                <p>
                  {isZh
                    ? "这里保留轻量输入，只负责记录；列表管理仍然在左侧。"
                    : "Use this lightweight form to capture an idea without turning the left list into an input area."}
                </p>
              </header>
              <form className="inline-form collection-form-grid" onSubmit={create}>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={isZh ? "想法标题" : "Idea title"}
                />
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  placeholder={isZh ? "补充一句描述，记录画面、场景或问题" : "Add context, scenes, or the problem behind the idea"}
                />
                <input
                  value={tagsInput}
                  onChange={(event) => setTagsInput(event.target.value)}
                  placeholder={isZh ? "标签，逗号分隔" : "Tags, comma-separated"}
                />
                <div className="form-actions">
                  <button type="submit" className="primary" disabled={creating || !title.trim()}>
                    <Plus size={16} />
                    {creating ? (isZh ? "保存中" : "Saving") : isZh ? "保存想法" : "Save Idea"}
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
                  placeholder={isZh ? "筛选卡片标题、描述、标签" : "Filter cards by title, description, tags"}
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
                className={selectedCategory === "all" ? "active" : ""}
                onClick={() => setSelectedCategory("all")}
              >
                {isZh ? "全部" : "All"} ({items.length})
              </button>
              {categories.map(([tag, count]) => (
                <button
                  type="button"
                  key={tag}
                  className={selectedCategory === tag ? "active" : ""}
                  onClick={() => setSelectedCategory(tag)}
                >
                  {tag} ({count})
                </button>
              ))}
            </div>

            <div className="card-grid dreamy-grid">
              {boardItems.length > 0 ? (
                boardItems.map((item) => (
                  <article
                    key={item.id}
                    className={`workspace-card dreamy-card ${selectedIdeaId === item.id ? "is-selected" : ""}`}
                    onClick={() => setSelectedIdeaId(item.id)}
                  >
                    <div className="workspace-card-head">
                      <h3>{item.title}</h3>
                      <span className="small-tag">
                        <Tag size={12} />
                        {item.tags.length}
                      </span>
                    </div>
                    <p className="workspace-card-body">
                      {item.rawDescription ||
                        (isZh
                          ? "这个想法还没有补充更多描述。"
                          : "This idea does not have additional context yet.")}
                    </p>
                    {item.tags.length > 0 ? (
                      <div className="tag-list">
                        {item.tags.map((tag) => (
                          <span key={tag} className="mini-tag">
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <div className="workspace-card-foot">
                      <span>{formatDate(item.updatedAt, isZh)}</span>
                      <div className="card-actions">
                        <button type="button" onClick={() => openQuickDiagnosis(item)}>
                          <ArrowRight size={14} />
                          {isZh ? "诊断" : "Diagnose"}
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
                    <div className="dreamy-card-glow" />
                  </article>
                ))
              ) : (
                <article className="workspace-card empty-card">
                  <Lightbulb size={20} />
                  <h3>{isZh ? "没有匹配的想法卡片" : "No matching idea cards"}</h3>
                  <p>
                    {isZh
                      ? "换个检索词，或者新建一条更天马行空的想法。"
                      : "Try another search term or capture a more speculative idea."}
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
