import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarClock, KanbanSquare, Plus, Search, Sparkles, Trash2 } from "lucide-react";

import { DropdownSelect } from "../components/dropdown-select";
import { previewFeatureConfig } from "../data/preview-config";
import { useGlobalChatOptional } from "../contexts/global-chat-context";
import {
  createJourneyEvent,
  createJourneyLink,
  createProjectItem,
  deleteProjectItem,
  listOpportunitySessions,
  listProjectItems,
} from "../lib/storage-api";
import type { OpportunitySession, ProjectItem } from "../types/storage";

type ProjectsViewProps = { isZh: boolean };

export function ProjectsView({ isZh }: ProjectsViewProps) {
  const navigate = useNavigate();
  const setPageContext = useGlobalChatOptional()?.setPageContext;
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunitySession[]>([]);
  const [searchKw, setSearchKw] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [sourceOpportunityId, setSourceOpportunityId] = useState("");
  const [owner, setOwner] = useState("");
  const [projectStatus, setProjectStatus] = useState("planning");
  const [mvpStatus, setMvpStatus] = useState("scope");
  const [summary, setSummary] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [targetReleaseAt, setTargetReleaseAt] = useState("");

  useEffect(() => {
    void Promise.all([listProjectItems(), listOpportunitySessions()])
      .then(([projectRows, opportunityRows]) => {
        setProjects(projectRows);
        setOpportunities(opportunityRows);
      })
      .catch((err) => setError(String(err)));
  }, []);

  useEffect(() => {
    setPageContext?.({
      topic: "projects_list",
      topicLabelZh: "项目",
      topicLabelEn: "Projects",
      summary: isZh
        ? "用户正在推进 MVP 项目，可讨论功能拆解、验证节奏、任务优先级与里程碑。"
        : "User is managing MVP projects and can discuss scope, validation, task priorities, and milestones.",
      personas: [],
    });
  }, [isZh, setPageContext]);

  const reachedLimit = projects.length >= previewFeatureConfig.projects.maxCount;

  const filteredProjects = useMemo(() => {
    return projects.filter((item) => {
      if (statusFilter && item.mvpStatus !== statusFilter && item.projectStatus !== statusFilter) return false;
      if (!searchKw.trim()) return true;
      const kw = searchKw.toLowerCase();
      return [
        item.title,
        item.summary,
        item.nextAction,
        item.owner,
        item.projectCode,
      ].join(" ").toLowerCase().includes(kw);
    });
  }, [projects, searchKw, statusFilter]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || reachedLimit) return;
    try {
      const created = await createProjectItem({
        title: title.trim(),
        sourceOpportunityId: sourceOpportunityId || null,
        owner: owner.trim(),
        projectStatus,
        mvpStatus,
        summary: summary.trim(),
        nextAction: nextAction.trim(),
        targetReleaseAt: targetReleaseAt || null,
        metricsJson: JSON.stringify({ progress: 0 }),
        scopeJson: JSON.stringify({ sections: [] }),
      });
      if (sourceOpportunityId) {
        await Promise.all([
          createJourneyLink({
            fromType: "opportunity",
            fromId: sourceOpportunityId,
            toType: "project",
            toId: created.id,
            relationType: "promoted_to_project",
          }),
          createJourneyEvent({
            entityType: "project",
            entityId: created.id,
            eventType: "project_created",
            eventTitle: isZh ? "机会升级为项目" : "Opportunity promoted to project",
            eventSummary: created.summary,
            fromStatus: "opportunity",
            toStatus: created.projectStatus,
            metadataJson: JSON.stringify({ sourceOpportunityId }),
          }),
        ]);
      }
      setProjects((curr) => [created, ...curr]);
      setTitle("");
      setSourceOpportunityId("");
      setOwner("");
      setProjectStatus("planning");
      setMvpStatus("scope");
      setSummary("");
      setNextAction("");
      setTargetReleaseAt("");
      setShowCreate(false);
      navigate(`/projects/${created.id}`);
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(isZh ? "确定删除这个项目预览吗？" : "Delete this preview project?")) return;
    try {
      await deleteProjectItem(id);
      setProjects((curr) => curr.filter((item) => item.id !== id));
    } catch (err) {
      setError(String(err));
    }
  };

  const statusOptions = [
    { value: "", label: isZh ? "全部状态" : "All statuses" },
    { value: "planning", label: isZh ? "规划中" : "Planning" },
    { value: "building", label: isZh ? "开发中" : "Building" },
    { value: "testing", label: isZh ? "测试中" : "Testing" },
    { value: "validated", label: isZh ? "已验证" : "Validated" },
    { value: "scope", label: isZh ? "MVP 范围" : "MVP Scope" },
    { value: "design", label: isZh ? "MVP 设计" : "MVP Design" },
  ];

  return (
    <div className="workspace-stack">
      <div className="glass-header">
        <div>
          <h2><KanbanSquare size={22} className="tag tag-gray" style={{ padding: 8, borderRadius: 12 }} /> {isZh ? "项目预览工作台" : "Project Preview Workspace"}</h2>
          <p>{isZh ? "围绕 MVP 看板、功能拆解和节奏推进的预览功能。" : "Preview workspace focused on MVP boards, feature breakdown, and execution cadence."}</p>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div className="search-wrap">
            <Search size={16} />
            <input value={searchKw} onChange={(e) => setSearchKw(e.target.value)} placeholder={isZh ? "搜索项目..." : "Search projects..."} />
          </div>
          <DropdownSelect value={statusFilter} onChange={setStatusFilter} options={statusOptions} className="phase-dropdown" />
          <button className="btn btn-primary" onClick={() => setShowCreate((value) => !value)} disabled={reachedLimit}>
            <Plus size={16} />
            {isZh ? "新建项目" : "New Project"}
          </button>
        </div>
      </div>

      <div className="panel preview-banner">
        <div>
          <strong>{isZh ? "预览功能" : "Preview feature"}</strong>
          <p>{isZh ? `当前版本最多创建 ${previewFeatureConfig.projects.maxCount} 个项目，用于体验 MVP 看板与链路关系。` : `You can create up to ${previewFeatureConfig.projects.maxCount} projects in preview mode.`}</p>
        </div>
        <span className="tag tag-gray">{projects.length}/{previewFeatureConfig.projects.maxCount}</span>
      </div>

      {showCreate && (
        <div className="panel">
          <div className="panel-header">
            <h2>{isZh ? "新建项目" : "New Project"}</h2>
            <p>{isZh ? "项目强调 MVP 看板、功能拆解和验证节奏。" : "Projects focus on MVP board, feature breakdown, and validation cadence."}</p>
          </div>
          <form className="form-group" onSubmit={handleCreate}>
            <div className="form-grid form-grid-2">
              <label>
                <span className="form-control-label">{isZh ? "项目标题" : "Project Title"}</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isZh ? "例如：独立开发者 MVP 看板" : "e.g. Indie MVP Board"} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "来源机会" : "Source Opportunity"}</span>
                <DropdownSelect
                  value={sourceOpportunityId}
                  onChange={setSourceOpportunityId}
                  options={[
                    { value: "", label: isZh ? "暂不关联" : "No link yet" },
                    ...opportunities.map((item) => ({ value: item.id, label: item.title })),
                  ]}
                />
              </label>
            </div>
            <div className="form-grid form-grid-3">
              <label>
                <span className="form-control-label">{isZh ? "负责人" : "Owner"}</span>
                <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder={isZh ? "例如：你自己" : "e.g. Yourself"} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "项目状态" : "Project Status"}</span>
                <DropdownSelect
                  value={projectStatus}
                  onChange={setProjectStatus}
                  options={[
                    { value: "planning", label: isZh ? "规划中" : "Planning" },
                    { value: "building", label: isZh ? "开发中" : "Building" },
                    { value: "testing", label: isZh ? "测试中" : "Testing" },
                    { value: "validated", label: isZh ? "已验证" : "Validated" },
                  ]}
                />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "MVP 状态" : "MVP Status"}</span>
                <DropdownSelect
                  value={mvpStatus}
                  onChange={setMvpStatus}
                  options={[
                    { value: "scope", label: isZh ? "范围定义" : "Scope" },
                    { value: "design", label: isZh ? "设计中" : "Design" },
                    { value: "building", label: isZh ? "开发中" : "Building" },
                    { value: "testing", label: isZh ? "测试中" : "Testing" },
                    { value: "validated", label: isZh ? "已验证" : "Validated" },
                  ]}
                />
              </label>
            </div>
            <div className="form-grid form-grid-2">
              <label>
                <span className="form-control-label">{isZh ? "阶段摘要" : "Summary"}</span>
                <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={isZh ? "这个 MVP 主要验证什么？" : "What is this MVP trying to validate?"} />
              </label>
              <label>
                <span className="form-control-label">{isZh ? "下一步动作" : "Next Action"}</span>
                <textarea rows={3} value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder={isZh ? "下一步最关键动作是什么？" : "What is the next critical move?"} />
              </label>
            </div>
            <label>
              <span className="form-control-label">{isZh ? "目标上线时间" : "Target Release"}</span>
              <input type="date" value={targetReleaseAt} onChange={(e) => setTargetReleaseAt(e.target.value)} />
            </label>
            <div className="form-actions-end">
              <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>{isZh ? "取消" : "Cancel"}</button>
              <button type="submit" className="btn btn-primary" disabled={!title.trim() || reachedLimit}>
                <Sparkles size={16} />
                {isZh ? "创建项目" : "Create Project"}
              </button>
            </div>
          </form>
        </div>
      )}

      {error ? <div className="error-text">{error}</div> : null}

      <div className="card-grid">
        {filteredProjects.map((item) => (
          <article key={item.id} className="card">
            <div className="card-head">
              <div>
                <h3>{item.title}</h3>
                <div className="card-foot">
                  <span className="tag tag-gray">{item.projectStatus}</span>
                  <span className="tag tag-gray">{item.mvpStatus}</span>
                </div>
              </div>
              <button className="icon-btn danger" onClick={() => handleDelete(item.id)}>
                <Trash2 size={14} />
              </button>
            </div>
            <p className="card-body">{item.summary || (isZh ? "暂无摘要，进入详情完善 MVP 范围与功能拆解。" : "No summary yet. Open detail to refine MVP scope.")}</p>
            <div className="metric-row">
              <span><CalendarClock size={14} /> {item.targetReleaseAt || (isZh ? "未设置上线时间" : "No target release")}</span>
              <span>{item.owner || (isZh ? "未设置负责人" : "No owner")}</span>
            </div>
            <div className="card-actions card-actions-start">
              <button className="btn btn-secondary" onClick={() => navigate(`/projects/${item.id}`)}>
                {isZh ? "进入详情" : "Open"}
              </button>
            </div>
            <small className="muted-copy">{item.nextAction || (isZh ? "下一步动作待补充" : "Next action pending")}</small>
          </article>
        ))}
        {!filteredProjects.length ? (
          <div className="empty-list" style={{ gridColumn: "1 / -1" }}>
            {isZh ? "还没有项目预览。可以从机会升级，也可以直接新建。" : "No projects yet. Promote one from opportunities or create a new project."}
          </div>
        ) : null}
      </div>
    </div>
  );
}

