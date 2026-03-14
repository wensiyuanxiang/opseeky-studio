import { FormEvent, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import {
  createCreativeItem,
  deleteCreativeItem,
  listCreativeItems,
  updateCreativeItem,
} from "../lib/storage-api";
import type { CreativeItem } from "../types/storage";

function formatDate(input: string) {
  return new Date(input).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CreativityView() {
  const [items, setItems] = useState<CreativeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listCreativeItems();
      setItems(rows);
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const row = await createCreativeItem({
        title: title.trim(),
        content: content.trim(),
      });
      setItems((current) => [row, ...current]);
      setTitle("");
      setContent("");
    } catch (unknownError) {
      setError(String(unknownError));
    } finally {
      setCreating(false);
    }
  };

  const saveTitle = async (id: string) => {
    if (!editingTitle.trim()) return;
    setError(null);
    try {
      const updated = await updateCreativeItem({
        id,
        title: editingTitle.trim(),
      });
      setItems((current) => current.map((item) => (item.id === id ? updated : item)));
      setEditingId(null);
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await deleteCreativeItem(id);
      setItems((current) => current.filter((item) => item.id !== id));
    } catch (unknownError) {
      setError(String(unknownError));
    }
  };

  return (
    <div className="workspace-stack">
      <section className="panel">
        <header className="panel-header">
          <h2>Creativity Management</h2>
          <p>Store inspirations, interview insights, and reusable creative blocks.</p>
        </header>
        <form className="inline-form" onSubmit={create}>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Creative note title"
          />
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Capture inspiration, references, or snippets..."
            rows={3}
          />
          <button type="submit" className="primary" disabled={creating || !title.trim()}>
            <Plus size={16} />
            Add Creative Item
          </button>
        </form>
        {error ? <p className="error-text">{error}</p> : null}
      </section>

      <section className="panel">
        <header className="panel-header">
          <h2>Creative Cards</h2>
          <p>{loading ? "Loading..." : `${items.length} item(s)`}</p>
        </header>
        {loading ? null : (
          <div className="card-grid">
            {items.map((item) => (
              <article className="workspace-card" key={item.id}>
                <div className="workspace-card-head">
                  {editingId === item.id ? (
                    <input
                      value={editingTitle}
                      onChange={(event) => setEditingTitle(event.target.value)}
                      onBlur={() => saveTitle(item.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          saveTitle(item.id);
                        }
                      }}
                      autoFocus
                    />
                  ) : (
                    <h3>{item.title}</h3>
                  )}
                  <span className="small-tag">{item.source}</span>
                </div>
                <p className="workspace-card-body">{item.content || "No content yet."}</p>
                <div className="workspace-card-foot">
                  <span>{formatDate(item.updatedAt)}</span>
                  <div className="card-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditingTitle(item.title);
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                    <button type="button" onClick={() => remove(item.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
