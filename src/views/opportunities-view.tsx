import { FormEvent, useEffect, useState } from "react";
import { Plus, Search, Trash2, Edit3, Save, X, Target, Filter } from "lucide-react";

import {
  createOpportunitySession,
  deleteOpportunitySession,
  listOpportunitySessions,
  updateOpportunitySession,
} from "../lib/storage-api";
import type { OpportunitySession } from "../types/storage";
import { DropdownSelect } from "../components/dropdown-select";

type OpportunitiesViewProps = { isZh: boolean };

export function OpportunitiesView({ isZh }: OpportunitiesViewProps) {
  const [sessions, setSessions] = useState<OpportunitySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter
  const [activePhase, setActivePhase] = useState<string>("");

  // Form states
  const [title, setTitle] = useState("");
  const [rawDescription, setRawDescription] = useState("");
  const [rawTargetUser, setRawTargetUser] = useState("");
  const [rawProblem, setRawProblem] = useState("");

  const [searchKw, setSearchKw] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [editTitle, setEditTitle] = useState("");
  const [editCat, setEditCat] = useState("");
  const [editUser, setEditUser] = useState("");
  const [editProb, setEditProb] = useState("");

  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    refresh();
  }, []);

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listOpportunitySessions();
      setSessions(rows);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const row = await createOpportunitySession({
        title: title.trim(),
        rawDescription: rawDescription.trim(),
        rawTargetUser: rawTargetUser.trim(),
        rawProblem: rawProblem.trim(),
        phase: "phase1",
        currentStep: 1
      });
      setSessions([row, ...sessions]);
      setTitle("");
      setRawDescription("");
      setRawTargetUser("");
      setRawProblem("");
      setShowCreate(false);
    } catch (e) {
      setError(String(e));
    }
  };

  const startEdit = (sess: OpportunitySession) => {
    setEditingId(sess.id);
    setEditTitle(sess.title);
    setEditCat(sess.opportunityType || "");
    setEditUser(sess.rawTargetUser || "");
    setEditProb(sess.rawProblem || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = async () => {
    if (!editingId || !editTitle.trim()) return;
    try {
      const updated = await updateOpportunitySession({
        id: editingId,
        title: editTitle.trim(),
        opportunityType: editCat.trim() || undefined,
        rawTargetUser: editUser.trim(),
        rawProblem: editProb.trim(),
      });
      setSessions(curr => curr.map(item => item.id === editingId ? updated : item));
      setEditingId(null);
    } catch (e) {
      setError(String(e));
    }
  };

  const removeSession = async (id: string) => {
    if (!confirm(isZh ? "确定删除此机会吗？相关数据将不可恢复。" : "Delete this opportunity? All analysis data will be lost.")) return;
    try {
      await deleteOpportunitySession(id);
      setSessions(curr => curr.filter(i => i.id !== id));
    } catch (e) {
      setError(String(e));
    }
  };

  const filtered = sessions.filter(i => {
    if (activePhase && i.phase !== activePhase) return false;
    if (!searchKw) return true;
    const kw = searchKw.toLowerCase();
    return i.title.toLowerCase().includes(kw) || i.rawTargetUser?.toLowerCase().includes(kw) || i.rawProblem?.toLowerCase().includes(kw);
  });

  return (
    <div className="immersive-workspace" style={{ maxWidth: 1000, margin: "0 auto", width: "100%" }}>
      <div className="glass-header" style={{ marginBottom: 32 }}>
        <h2><Target size={24} className="tag-blue tag" style={{ padding: 8, borderRadius: 12 }} /> {isZh ? "机会看板" : "Opportunity Board"}</h2>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div className="search-wrap">
            <Search size={16} />
            <input
              placeholder={isZh ? "搜索项目..." : "Search..."}
              value={searchKw}
              onChange={e => setSearchKw(e.target.value)}
              style={{ width: 220 }}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Filter size={16} style={{ color: "var(--text-muted)" }} />
            <DropdownSelect
              value={activePhase}
              onChange={setActivePhase}
              options={[
                { value: "", label: isZh ? "所有阶段" : "All Phases" },
                { value: "phase1", label: "Phase 1" },
                { value: "phase2", label: "Phase 2" },
                { value: "phase3", label: "Phase 3" }
              ]}
              className="phase-dropdown"
            />
          </div>

          <button className="btn btn-primary" onClick={() => setShowCreate(!showCreate)}>
            {showCreate ? <X size={16} /> : <Plus size={16} />}
            {isZh ? (showCreate ? "取消" : "立项档案") : (showCreate ? "Cancel" : "New Record")}
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="panel" style={{ marginBottom: 32 }}>
          <div className="form-header-group">
            <h3>{isZh ? "机会信息" : "Opportunity Info"}</h3>
            <p>{isZh ? "不用担心写得不专业，就像和好友聊天一样，随便说说你的想法。AI 会帮你把它变成一份专业分析。" : "Don't worry about being professional, just chat about what you want to build."}</p>
          </div>

          <form className="form-group" onSubmit={handleCreate}>
            <div className="form-group">
              <label>
                <span className="form-control-label">{isZh ? "机会代号/名称" : "Opportunity Name"} <span className="required-star">*</span></span>
                <input
                  placeholder={isZh ? "给项目起个代号 (必填)" : "A catchy name or code name (Required)"}
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  style={{ fontSize: "1.05rem", fontWeight: 500 }}
                />
              </label>
            </div>

            <div className="form-group" style={{ marginTop: 8 }}>
              <label>
                <span className="form-control-label">{isZh ? "机会/想法描述" : "Opportunity Description"}</span>
                <textarea
                  placeholder={isZh ? "随便说说你想做什么，比如「帮大学生拼团点外卖的小程序」" : "What are you trying to do? e.g. A mini-program for college students to group-order food."}
                  value={rawDescription}
                  onChange={e => setRawDescription(e.target.value)}
                  rows={3}
                />
              </label>
            </div>

            <div className="form-grid form-grid-2" style={{ marginTop: 8 }}>
              <div className="form-group">
                <label>
                  <span className="form-control-label">{isZh ? "目标用户是谁" : "Target User"}</span>
                  <input
                    placeholder={isZh ? "谁会用？越具体越好，比如「住校舍的大学生」" : "Who uses this? e.g. College students living in dorms."}
                    value={rawTargetUser}
                    onChange={e => setRawTargetUser(e.target.value)}
                  />
                </label>
              </div>
              <div className="form-group">
                <label>
                  <span className="form-control-label">{isZh ? "它解决什么问题" : "Problem to Solve"}</span>
                  <input
                    placeholder={isZh ? "他们现在最烦的是什么？为什么现有方案不够好？" : "What sucks right now? Why are current solutions bad?"}
                    value={rawProblem}
                    onChange={e => setRawProblem(e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 24, gap: 12 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>
                {isZh ? "取消" : "Cancel"}
              </button>
              <button type="submit" className="btn btn-primary" disabled={!title.trim()}>
                <Plus size={16} /> {isZh ? "创建项目档案" : "Create Record"}
              </button>
            </div>
          </form>
        </div>
      )}

      {error && <div className="error-text" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card-grid">
        {filtered.map(sess => (
          <div key={sess.id} className="card">
            {editingId === sess.id ? (
              <div className="form-group">
                <input value={editTitle} onChange={e => setEditTitle(e.target.value)} placeholder="Title" />
                <input value={editCat} onChange={e => setEditCat(e.target.value)} placeholder="Category" />
                <input value={editUser} onChange={e => setEditUser(e.target.value)} placeholder="Target User" />
                <input value={editProb} onChange={e => setEditProb(e.target.value)} placeholder="Problem" />
                <div className="card-actions" style={{ marginTop: 8 }}>
                  <button className="btn btn-primary" onClick={saveEdit}><Save size={14} /> {isZh ? "保存" : "Save"}</button>
                  <button className="btn btn-secondary" onClick={cancelEdit}><X size={14} /> {isZh ? "取消" : "Cancel"}</button>
                </div>
              </div>
            ) : (
              <>
                <div className="card-head">
                  <h3>{sess.title}</h3>
                  <div className="card-actions">
                    <button className="icon-btn" onClick={() => startEdit(sess)}><Edit3 size={14} /></button>
                    <button className="icon-btn danger" onClick={() => removeSession(sess.id)}><Trash2 size={14} /></button>
                  </div>
                </div>

                <div className="card-body" style={{ lineHeight: 1.6 }}>
                  {sess.rawTargetUser && <div><strong>User: </strong>{sess.rawTargetUser}</div>}
                  {sess.rawProblem && <div><strong>Prob: </strong>{sess.rawProblem}</div>}
                  {!sess.rawProblem && !sess.rawTargetUser && sess.rawDescription}
                </div>

                <div className="card-foot">
                  <span className="tag tag-gray">Step {sess.currentStep}</span>
                  <div className="card-actions">
                    <span className="tag tag-blue" style={{ textTransform: "uppercase" }}>{sess.phase}</span>
                    {sess.scoreOverall != null && <span className="tag tag-green">Score: {sess.scoreOverall}</span>}
                  </div>
                </div>
              </>
            )}
          </div>
        ))}

        {filtered.length === 0 && !loading && !showCreate && (
          <div className="empty-list" style={{ gridColumn: "1 / -1", padding: 60 }}>
            {isZh ? "没有满足条件的项目。你可以点击右上角创建新的立项档案。" : "No opportunities match your criteria."}
          </div>
        )}
      </div>
    </div>
  );
}
