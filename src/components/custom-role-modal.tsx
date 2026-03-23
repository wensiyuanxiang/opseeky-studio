import { useState, useEffect } from "react";
import { X, Trash2 } from "lucide-react";
import type { CustomRole } from "../types/storage";

export type CustomRoleModalPayload =
  | { kind: "add" }
  | { kind: "edit"; role: CustomRole };

type CustomRoleModalProps = {
  isZh: boolean;
  payload: CustomRoleModalPayload | null;
  onClose: () => void;
  onSave: (payload: { id?: string; name: string; systemPrompt: string; description: string }) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
};

export function CustomRoleModal({ isZh, payload, onClose, onSave, onDelete }: CustomRoleModalProps) {
  const [name, setName] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [description, setDescription] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** In-app confirm; avoid window.confirm (often broken or invisible in Tauri webviews). */
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (payload?.kind === "edit") {
      setName(payload.role.name);
      setSystemPrompt(payload.role.systemPrompt);
      setDescription(payload.role.description);
    } else if (payload?.kind === "add") {
      setName("");
      setSystemPrompt("");
      setDescription("");
    }
    setSaveError(null);
    setSaving(false);
    setDeleteConfirm(false);
  }, [payload]);

  const visible = payload !== null;
  if (!visible) return null;

  const isEdit = payload.kind === "edit";
  const title = isEdit
    ? (isZh ? "编辑角色" : "Edit role")
    : (isZh ? "添加角色" : "Add role");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    const p = systemPrompt.trim();
    if (!n) return;
    setSaveError(null);
    setSaving(true);
    try {
      if (isEdit && payload.kind === "edit") {
        await Promise.resolve(onSave({ id: payload.role.id, name: n, systemPrompt: p, description: description.trim() }));
      } else {
        await Promise.resolve(onSave({ name: n, systemPrompt: p, description: description.trim() }));
      }
      onClose();
    } catch (err) {
      const msg =
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : isZh
              ? "保存失败，请重试。"
              : "Save failed. Please try again.";
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!isEdit || payload.kind !== "edit" || !onDelete) return;
    setSaveError(null);
    setSaving(true);
    try {
      await Promise.resolve(onDelete(payload.role.id));
      setDeleteConfirm(false);
      onClose();
    } catch (err) {
      const msg =
        typeof err === "string"
          ? err
          : err instanceof Error
            ? err.message
            : isZh
              ? "删除失败，请重试。"
              : "Delete failed. Please try again.";
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="role-profile-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="role-profile-modal custom-role-modal" onClick={(e) => e.stopPropagation()}>
        <div className="role-profile-header">
          <h2 className="role-profile-title">{title}</h2>
          <button type="button" className="role-profile-close" onClick={onClose} aria-label={isZh ? "关闭" : "Close"}>
            <X size={18} />
          </button>
        </div>
        <form className="role-profile-body custom-role-form" onSubmit={handleSubmit}>
          {saveError ? (
            <p className="custom-role-save-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <div className="custom-role-field">
            <label className="custom-role-label">{isZh ? "名称" : "Name"}</label>
            <input
              type="text"
              className="custom-role-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isZh ? "为角色起个名字" : "Name this role"}
              required
            />
          </div>
          <div className="custom-role-field">
            <label className="custom-role-label">{isZh ? "简介（可选）" : "Description (optional)"}</label>
            <input
              type="text"
              className="custom-role-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isZh ? "简短描述该角色的用途" : "Brief description"}
            />
          </div>
          <div className="custom-role-field">
            <label className="custom-role-label">{isZh ? "系统提示词" : "System prompt"}</label>
            <textarea
              className="custom-role-textarea"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder={isZh ? "描述该角色的人设与对话时的行为指令" : "Describe the role and instructions for chat"}
              rows={8}
              required
            />
          </div>
          <div className="custom-role-actions">
            {isEdit && payload.kind === "edit" && onDelete && !deleteConfirm && (
              <button
                type="button"
                className="btn btn-ghost danger"
                onClick={() => setDeleteConfirm(true)}
                disabled={saving}
              >
                <Trash2 size={14} />
                {isZh ? "删除" : "Delete"}
              </button>
            )}
            {isEdit && payload.kind === "edit" && onDelete && deleteConfirm && (
              <div className="custom-role-delete-confirm" role="group" aria-label={isZh ? "确认删除" : "Confirm delete"}>
                <span className="custom-role-delete-confirm-text">
                  {isZh ? "确定删除该角色？不可恢复。" : "Delete this role permanently?"}
                </span>
                <div className="custom-role-delete-confirm-btns">
                  <button type="button" className="btn btn-ghost" onClick={() => setDeleteConfirm(false)} disabled={saving}>
                    {isZh ? "取消" : "Cancel"}
                  </button>
                  <button type="button" className="btn btn-primary danger" onClick={() => void executeDelete()} disabled={saving}>
                    {saving ? (isZh ? "删除中…" : "Deleting…") : isZh ? "确认删除" : "Delete"}
                  </button>
                </div>
              </div>
            )}
            <div className="custom-role-actions-right">
              <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
                {isZh ? "取消" : "Cancel"}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!name.trim() || !systemPrompt.trim() || saving}
              >
                {saving ? (isZh ? "保存中…" : "Saving…") : isZh ? "保存" : "Save"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
