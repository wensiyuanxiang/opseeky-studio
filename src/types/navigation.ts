import type { LucideIcon } from "lucide-react";

export type WorkspaceNavItem = {
  key: string;
  label: string;
  description: string;
  path: string;
  icon: LucideIcon;
  badge?: string;
};
