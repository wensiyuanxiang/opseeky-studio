import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search, Trash2, Edit3, Save, X, Target, Filter, ArrowUpRight } from "lucide-react";
import { useGlobalChatOptional } from "../contexts/global-chat-context";

import {
  createJourneyEvent,
  createJourneyLink,
  createOpportunitySession,
  createProjectItem,
  deleteOpportunitySession,
  listIdeaItems,
  listOpportunitySessions,
  listProjectItems,
  updateOpportunitySession,
} from "../lib/storage-api";
import type { IdeaItem, OpportunitySession, ProjectItem } from "../types/storage";
import { DropdownSelect } from "../components/dropdown-select";
import { previewFeatureConfig } from "../data/preview-config";

type OpportunitiesViewProps = { isZh: boolean };

export function OpportunitiesView({ isZh }: OpportunitiesViewProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const [sessions, setSessions] = useState<OpportunitySession[]>([]);
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter
  const [activePhase, setActivePhase] = useState<string>("");

  // Form states
  const [title, setTitle] = useState("");
  const [sourceIdeaId, setSourceIdeaId] = useState("");
  const [rawDescription, setRawDescription] = useState("");
  const [rawTargetUser, setRawTargetUser] = useState("");
  const [rawProblem, setRawProblem] = useState("");
  const [opportunityType, setOpportunityType] = useState("创业正式分析");
  const [hasSeenPayment, setHasSeenPayment] = useState("不确定");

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

  useEffect(() => {
    listIdeaItems().then(setIdeas).catch(console.error);
    listProjectItems().then(setProjects).catch(console.error);
  }, []);

  useEffect(() => {
    const nextSourceIdeaId = searchParams.get("sourceIdeaId");
    const nextTitle = searchParams.get("title");
    const nextDescription = searchParams.get("description");
    if (nextSourceIdeaId) {
      setSourceIdeaId(nextSourceIdeaId);
      setShowCreate(true);
    }
    if (nextTitle) setTitle(nextTitle);
    if (nextDescription) setRawDescription(nextDescription);
  }, [searchParams]);

  useEffect(() => {
    setPageContext?.({
      topic: "opportunities_list",
      topicLabelZh: "机会列表",
      topicLabelEn: "Opportunities",
      summary: isZh
        ? "用户正在浏览机会列表，可讨论深度分析、阶段推进、立项档案等。"
        : "User is on the opportunity list; can discuss deep analysis, phases, and records.",
      personas: [],
    });
  }, [setPageContext, isZh]);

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
        sourceIdeaId: sourceIdeaId || null,
        rawDescription: rawDescription.trim(),
        rawTargetUser: rawTargetUser.trim(),
        rawProblem: rawProblem.trim(),
        opportunityType: opportunityType,
        dataJson: JSON.stringify({ hasSeenPayment }),
        phase: "phase1",
        currentStep: 1
      });
      setSessions([row, ...sessions]);
      setTitle("");
      setSourceIdeaId("");
      setRawDescription("");
      setRawTargetUser("");
      setRawProblem("");
      setOpportunityType("创业正式分析");
      setHasSeenPayment("不确定");
      setShowCreate(false);
      navigate(`/opportunities/${row.id}`);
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

  const canPromoteToProject = projects.length < previewFeatureConfig.projects.maxCount;

  const promoteToProject = async (session: OpportunitySession) => {
    if (!canPromoteToProject) return;
    try {
      const created = await createProjectItem({
        title: session.title,
        sourceOpportunityId: session.id,
        summary: session.rawDescription,
        nextAction: isZh ? "补齐 MVP 范围与首批任务卡" : "Define MVP scope and first task cards",
        projectStatus: "planning",
        mvpStatus: "scope",
      });
      await Promise.all([
        createJourneyLink({
          fromType: "opportunity",
          fromId: session.id,
          toType: "project",
          toId: created.id,
          relationType: "promoted_to_project",
        }),
        createJourneyEvent({
          entityType: "project",
          entityId: created.id,
          eventType: "project_created",
          eventTitle: isZh ? "机会升级为项目" : "Opportunity promoted to project",
          eventSummary: session.title,
          metadataJson: JSON.stringify({ sourceOpportunityId: session.id }),
        }),
      ]);
      setProjects((curr) => [created, ...curr]);
      navigate(`/projects/${created.id}`);
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <div className="immersive-workspace" style={{ maxWidth: 1000, margin: "0 auto", width: "100%" }}>
      <div className="glass-header" style={{ marginBottom: 32 }}>
        <div>
          <h2><Target size={24} className="tag-blue tag" style={{ padding: 8, borderRadius: 12 }} /> {isZh ? "机会看板" : "Opportunity Board"}</h2>
          <p style={{ margin: "4px 0 0 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
            {isZh ? "立项后可进入该机会的深度分析，按 12 步逐步打磨。" : "Create an opportunity and open its 12-step deep analysis to refine step by step."}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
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

      <div className="panel preview-banner" style={{ marginBottom: 24 }}>
        <div>
          <strong>{isZh ? "链路升级" : "Lifecycle Promotion"}</strong>
          <p>{isZh ? `机会可以直接升级为项目。当前项目预览上限 ${previewFeatureConfig.projects.maxCount} 个。` : `You can promote an opportunity into a project. Preview limit: ${previewFeatureConfig.projects.maxCount} projects.`}</p>
        </div>
        <span className="tag tag-gray">{projects.length}/{previewFeatureConfig.projects.maxCount}</span>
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
                <span className="form-control-label">{isZh ? "来源想法" : "Source Idea"}</span>
                <DropdownSelect
                  value={sourceIdeaId}
                  onChange={setSourceIdeaId}
                  options={[
                    { value: "", label: isZh ? "暂不关联" : "No link yet" },
                    ...ideas.map((item) => ({ value: item.id, label: item.title })),
                  ]}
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

            <div className="form-grid form-grid-2" style={{ marginTop: 16 }}>
              <div className="form-group">
                <label>
                  <span className="form-control-label">{isZh ? "机会类型" : "Opportunity Type"}</span>
                </label>
                <div style={{ background: "var(--bg-panel)", border: "1px solid var(--line-strong)", borderRadius: "var(--radius-md)", display: "flex", padding: 6 }}>
                  <DropdownSelect
                    value={opportunityType}
                    onChange={setOpportunityType}
                    options={[
                      { value: "创业正式分析", label: isZh ? "创业正式分析" : "Formal Startup Analysis" },
                      { value: "想法测试", label: isZh ? "想法测试" : "Idea Test" }
                    ]}
                    className="w-full"
                    placeholder={isZh ? "创业正式分析" : "Formal Startup Analysis"}
                  />
                </div>
                {opportunityType === "创业正式分析" && (
                  <span className="form-control-hint" style={{ marginTop: 4 }}>
                    {isZh ? "该分类直接决定评估深度与风格：门控标准、评分侧重、报告语术均会按类型区分 (创业最严、想法测试更侧重可验证性)。" : "This defines the intensity of evaluation and reporting style (Startup is strictest)."}
                  </span>
                )}
              </div>
              <div className="form-group">
                <label>
                  <span className="form-control-label">{isZh ? "有没有见过有人为这类事付钱？" : "Have you seen anyone pay for this?"}</span>
                </label>
                <div style={{ background: "var(--bg-panel)", border: "1px solid var(--line-strong)", borderRadius: "var(--radius-md)", display: "flex", padding: 6 }}>
                  <DropdownSelect
                    value={hasSeenPayment}
                    onChange={setHasSeenPayment}
                    options={[
                      { value: "不确定", label: isZh ? "不确定" : "Not sure" },
                      { value: "很少见", label: isZh ? "很少见" : "Rarely" },
                      { value: "经常有人付费", label: isZh ? "经常有人付费" : "Often paid for" }
                    ]}
                    className="w-full"
                    placeholder={isZh ? "不确定" : "Not sure"}
                  />
                </div>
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
                <div className="card-actions" style={{ marginTop: 8, justifyContent: "flex-start" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: "0.85rem", padding: "6px 10px" }}
                    onClick={() => void promoteToProject(sess)}
                    disabled={!canPromoteToProject}
                  >
                    <ArrowUpRight size={14} />
                    {isZh ? "升级为项目" : "Promote to project"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ fontSize: "0.85rem", padding: "6px 10px" }}
                    onClick={() => navigate(`/opportunities/${sess.id}`)}
                  >
                    {isZh ? "进入深度分析" : "Open Deep Analysis"}
                  </button>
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
