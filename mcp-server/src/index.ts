#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod/v3";
import {
  createIdea, updateIdea, listIdeas, getIdea,
  createNote, updateNote, listNotes, getNote,
  createOpportunity, listOpportunities, getOpportunity,
  createProject, listProjects, getProject,
  searchAll, closeDb,
} from "./db.js";

const server = new McpServer({
  name: "opseeky",
  version: "0.1.0",
});

function textResult(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

// ---------------------------------------------------------------------------
// Ideas
// ---------------------------------------------------------------------------

server.tool(
  "save_idea",
  "Save a new idea or update an existing one. Use when the user has a new startup concept or wants to record a thought.",
  {
    id: z.string().optional().describe("If provided, update existing idea; otherwise create new"),
    title: z.string().describe("Idea title / name"),
    rawDescription: z.string().optional().describe("Detailed description of the idea"),
    tagsJson: z.string().optional().describe("JSON array of tag strings, e.g. [\"saas\",\"ai\"]"),
    status: z.enum(["draft", "exploring", "validated", "archived"]).optional().describe("Idea status"),
  },
  async (args) => {
    if (args.id) {
      return textResult({ action: "updated", idea: updateIdea({ id: args.id, title: args.title, rawDescription: args.rawDescription, tagsJson: args.tagsJson, status: args.status }) });
    }
    return textResult({ action: "created", idea: createIdea({ title: args.title, rawDescription: args.rawDescription, tagsJson: args.tagsJson, status: args.status }) });
  }
);

server.tool(
  "list_ideas",
  "List all saved ideas, optionally filtered by keyword.",
  { keyword: z.string().optional().describe("Optional keyword to filter by title or description") },
  async (args) => textResult(listIdeas(args.keyword))
);

server.tool(
  "get_idea",
  "Get a single idea by its ID.",
  { id: z.string().describe("Idea ID") },
  async (args) => {
    const r = getIdea(args.id);
    return r ? textResult(r) : textResult({ error: "Idea not found" });
  }
);

// ---------------------------------------------------------------------------
// Notes (creative_items)
// ---------------------------------------------------------------------------

server.tool(
  "save_note",
  "Save a new note or update an existing one. Use when the user wants to record a thought, insight, or creative snippet.",
  {
    id: z.string().optional().describe("If provided, update existing note; otherwise create new"),
    title: z.string().describe("Note title"),
    content: z.string().optional().describe("Note content / body text"),
    source: z.string().optional().describe("Where this note came from, defaults to 'mcp'"),
  },
  async (args) => {
    if (args.id) {
      return textResult({ action: "updated", note: updateNote({ id: args.id, title: args.title, content: args.content, source: args.source }) });
    }
    return textResult({ action: "created", note: createNote({ title: args.title, content: args.content, source: args.source }) });
  }
);

server.tool(
  "list_notes",
  "List all saved notes (creative items), optionally filtered by keyword.",
  { keyword: z.string().optional().describe("Optional keyword to filter") },
  async (args) => textResult(listNotes(args.keyword))
);

server.tool(
  "get_note",
  "Get a single note by its ID.",
  { id: z.string().describe("Note ID") },
  async (args) => {
    const r = getNote(args.id);
    return r ? textResult(r) : textResult({ error: "Note not found" });
  }
);

// ---------------------------------------------------------------------------
// Opportunities
// ---------------------------------------------------------------------------

server.tool(
  "save_opportunity",
  "Save a new opportunity for deep analysis. Use when the user identifies a business opportunity or market gap.",
  {
    title: z.string().describe("Opportunity title"),
    opportunityType: z.enum(["startup", "side_project", "freelance"]).optional().describe("Type of opportunity"),
    sourceIdeaId: z.string().optional().describe("ID of the source idea, if derived from an existing idea"),
    rawDescription: z.string().optional().describe("Detailed description"),
    rawTargetUser: z.string().optional().describe("Target user / customer description"),
    rawProblem: z.string().optional().describe("Problem being solved"),
  },
  async (args) => textResult({ action: "created", opportunity: createOpportunity(args) })
);

server.tool(
  "list_opportunities",
  "List all saved opportunities, optionally filtered by keyword.",
  { keyword: z.string().optional().describe("Optional keyword to filter") },
  async (args) => textResult(listOpportunities(args.keyword))
);

server.tool(
  "get_opportunity",
  "Get a single opportunity by its ID.",
  { id: z.string().describe("Opportunity ID") },
  async (args) => {
    const r = getOpportunity(args.id);
    return r ? textResult(r) : textResult({ error: "Opportunity not found" });
  }
);

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

server.tool(
  "save_project",
  "Save a new project. Use when the user turns an opportunity into an actionable project.",
  {
    title: z.string().describe("Project title"),
    projectCode: z.string().optional().describe("Short project code, e.g. 'PRJ-001'"),
    sourceOpportunityId: z.string().optional().describe("ID of the source opportunity"),
    projectStatus: z.enum(["planning", "active", "paused", "completed", "cancelled"]).optional().describe("Project status"),
    priority: z.enum(["low", "medium", "high", "critical"]).optional().describe("Priority level"),
    summary: z.string().optional().describe("Project summary / overview"),
    nextAction: z.string().optional().describe("Next action item"),
  },
  async (args) => textResult({ action: "created", project: createProject(args) })
);

server.tool(
  "list_projects",
  "List all saved projects, optionally filtered by keyword.",
  { keyword: z.string().optional().describe("Optional keyword to filter") },
  async (args) => textResult(listProjects(args.keyword))
);

server.tool(
  "get_project",
  "Get a single project by its ID.",
  { id: z.string().describe("Project ID") },
  async (args) => {
    const r = getProject(args.id);
    return r ? textResult(r) : textResult({ error: "Project not found" });
  }
);

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

server.tool(
  "search",
  "Search across all entity types (ideas, notes, opportunities, projects) by keyword. Returns a unified list sorted by last updated time.",
  { keyword: z.string().describe("Keyword to search") },
  async (args) => textResult(searchAll(args.keyword))
);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("OpSeeky MCP Server started (stdio)\n");
}

process.on("SIGINT", () => { closeDb(); process.exit(0); });
process.on("SIGTERM", () => { closeDb(); process.exit(0); });

main().catch((err) => {
  process.stderr.write(`Fatal: ${err}\n`);
  closeDb();
  process.exit(1);
});
