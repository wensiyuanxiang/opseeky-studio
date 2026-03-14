import {
  Binoculars,
  FolderKanban,
  Lightbulb,
  MessagesSquare,
  SearchCheck,
  Sparkles,
  Target,
  UserRoundCog,
} from "lucide-react";

import type { WorkspaceNavItem } from "../types/navigation";

export const workspaceNavItems: WorkspaceNavItem[] = [
  {
    key: "ideas",
    label: "Idea Management",
    description: "Capture and rank opportunity candidates",
    path: "/ideas",
    icon: Lightbulb,
  },
  {
    key: "creativity",
    label: "Creativity Management",
    description: "Track inspirations and reusable concepts",
    path: "/creativity",
    icon: Sparkles,
  },
  {
    key: "opportunities",
    label: "Opportunity Workspace",
    description: "Move ideas into structured opportunity sessions",
    path: "/opportunities",
    icon: Target,
  },
  {
    key: "quick-analysis",
    label: "3-Step Quick Validation",
    description: "Fast triage before deep analysis",
    path: "/analysis/quick",
    icon: SearchCheck,
    badge: "Core",
  },
  {
    key: "deep-analysis",
    label: "12-Step Deep Analysis",
    description: "Phase-driven opportunity intelligence",
    path: "/analysis/deep",
    icon: Binoculars,
    badge: "Core",
  },
  {
    key: "mvp-board",
    label: "MVP Board",
    description: "Roadmap and deliverable planning",
    path: "/mvp-board",
    icon: FolderKanban,
    badge: "Soon",
  },
  {
    key: "research-tools",
    label: "Research Toolkit",
    description: "Interview scripts and demand checks",
    path: "/research-tools",
    icon: MessagesSquare,
    badge: "Soon",
  },
  {
    key: "community",
    label: "Community",
    description: "Share ideas and learn from peers",
    path: "/community",
    icon: UserRoundCog,
    badge: "Soon",
  },
];

export const settingsPath = "/settings/model-center";
