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
  onSave: (payload: { id?: string; name: string; systemPrompt: string; description: string }) => void;
  onDelete?: (id: string) => void;
};

export function CustomRoleModal({ isZh, payload, onClose, onSave, onDelete }: CustomRoleModalProps) {
  const [name, setName] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [description, setDescription] = useState("");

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
  }, [payload]);

  const visible = payload !== null;
  if (!visible) return null;

  const isEdit = payload.kind === "edit";
  const title = isEdit
    ? (isZh ? "编辑角色" : "Edit role")
    : (isZh ? "添加角色" : "Add role");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    const p = systemPrompt.trim();
    if (!n) return;
    if (isEdit && payload.kind === "edit") {
      onSave({ id: payload.role.id, name: n, systemPrompt: p, description: description.trim() });
    } else {
      onSave({ name: n, systemPrompt: p, description: description.trim() });
    }
    onClose();
  };

  const handleDelete = () => {
    if (!isEdit || payload.kind !== "edit" || !onDelete) return;
    if (!window.confirm(isZh ? "确定删除该角色？此操作不可恢复。" : "Delete this role? This cannot be undone.")) return;
    onDelete(payload.role.id);
    onClose();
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
            {isEdit && payload.kind === "edit" && onDelete && (
              <button type="button" className="btn btn-ghost danger" onClick={handleDelete}>
                <Trash2 size={14} />
                {isZh ? "删除" : "Delete"}
              </button>
            )}
            <div className="custom-role-actions-right">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {isZh ? "取消" : "Cancel"}
              </button>
              <button type="submit" className="btn btn-primary" disabled={!name.trim() || !systemPrompt.trim()}>
                {isZh ? "保存" : "Save"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
