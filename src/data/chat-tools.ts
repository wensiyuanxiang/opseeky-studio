export const CHAT_TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "save_idea",
      description:
        "Save a new idea or update an existing one in the user's local workspace. " +
        "Use this when the user mentions saving an idea, has a new concept, or wants to record a thought for later.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "If updating an existing idea, its ID" },
          title: { type: "string", description: "Idea title" },
          rawDescription: { type: "string", description: "Detailed description" },
          tagsJson: { type: "string", description: "JSON array of tags, e.g. [\"saas\",\"ai\"]" },
          status: { type: "string", enum: ["draft", "exploring", "validated", "archived"] },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "save_note",
      description:
        "Save a creative note / insight to the user's local workspace. " +
        "Use when the user wants to jot down a thought, learning, or snippet.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "If updating, the note ID" },
          title: { type: "string", description: "Note title" },
          content: { type: "string", description: "Note body" },
          source: { type: "string", description: "Origin of the note, defaults to 'chat'" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "save_opportunity",
      description:
        "Save a new business opportunity to the user's workspace for deep analysis. " +
        "Use when the user identifies a market gap, validated idea worth pursuing, or business opportunity.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Opportunity title" },
          opportunityType: { type: "string", enum: ["startup", "side_project", "freelance"] },
          rawDescription: { type: "string", description: "Detailed description" },
          rawTargetUser: { type: "string", description: "Target user description" },
          rawProblem: { type: "string", description: "Problem being solved" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "save_project",
      description:
        "Save a new project to the user's workspace. " +
        "Use when the user decides to turn an idea or opportunity into an actionable project.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Project title" },
          projectCode: { type: "string", description: "Short code, e.g. PRJ-001" },
          projectStatus: { type: "string", enum: ["planning", "active", "paused", "completed", "cancelled"] },
          priority: { type: "string", enum: ["low", "medium", "high", "critical"] },
          summary: { type: "string", description: "Project summary" },
          nextAction: { type: "string", description: "Next action item" },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_ideas",
      description: "List existing ideas in the user's workspace, optionally filtered by keyword.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Optional keyword filter" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_notes",
      description: "List existing notes in the user's workspace, optionally filtered by keyword.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Optional keyword filter" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_opportunities",
      description: "List existing opportunities in the user's workspace, optionally filtered by keyword.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Optional keyword filter" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_projects",
      description: "List existing projects in the user's workspace, optionally filtered by keyword.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Optional keyword filter" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "search",
      description: "Search across all entity types (ideas, notes, opportunities, projects) by keyword.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Search keyword" },
        },
        required: ["keyword"],
      },
    },
  },
];

const TOOL_LABELS_ZH: Record<string, string> = {
  save_idea: "保存想法",
  save_note: "保存笔记",
  save_opportunity: "保存机会",
  save_project: "保存项目",
  list_ideas: "查看想法列表",
  list_notes: "查看笔记列表",
  list_opportunities: "查看机会列表",
  list_projects: "查看项目列表",
  search: "搜索",
};

const TOOL_LABELS_EN: Record<string, string> = {
  save_idea: "Saving idea",
  save_note: "Saving note",
  save_opportunity: "Saving opportunity",
  save_project: "Saving project",
  list_ideas: "Listing ideas",
  list_notes: "Listing notes",
  list_opportunities: "Listing opportunities",
  list_projects: "Listing projects",
  search: "Searching",
};

export function getToolLabel(toolName: string, isZh: boolean): string {
  return (isZh ? TOOL_LABELS_ZH : TOOL_LABELS_EN)[toolName] ?? toolName;
}
