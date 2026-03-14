import { PlaceholderView } from "../components/placeholder-view";

export function IdeasView() {
  return (
    <PlaceholderView
      title="Idea Management"
      subtitle="The intake lane for all potential opportunities."
      points={[
        "Capture ideas quickly with source tags and confidence score.",
        "Convert selected ideas into quick validation runs.",
        "Keep sync metadata per row for future cloud sync.",
      ]}
    />
  );
}

export function CreativityView() {
  return (
    <PlaceholderView
      title="Creativity Management"
      subtitle="Structure inspiration into reusable strategic assets."
      points={[
        "Store sparks from reading, conversations, and market signals.",
        "Link creative artifacts to opportunities and assumptions.",
        "Prepare future demand-calling workflows.",
      ]}
    />
  );
}

export function OpportunitiesView() {
  return (
    <PlaceholderView
      title="Opportunity Workspace"
      subtitle="Central board from idea to validated opportunity."
      points={[
        "Track progress from quick validation to deep analysis.",
        "Use phase states to gate readiness and reduce noise.",
        "Prepare downstream MVP planning and execution.",
      ]}
    />
  );
}

export function QuickAnalysisView() {
  return (
    <PlaceholderView
      title="3-Step Quick Validation"
      subtitle="Mirror the website quick diagnosis flow."
      points={[
        "Step 1: Analyze raw idea and extract weak assumptions.",
        "Step 2: Ask clarifying questions and collect responses.",
        "Step 3: Generate scored report and upgrade candidate.",
      ]}
    />
  );
}

export function DeepAnalysisView() {
  return (
    <PlaceholderView
      title="12-Step Deep Analysis"
      subtitle="Maintain compatibility with the website's phase pipeline."
      points={[
        "Phase 1: Restate, assumptions, personas, summary.",
        "Phase 2: Market, competitors, opportunity and risk.",
        "Phase 3: Positioning, pricing, canvas, MVP, brand.",
      ]}
    />
  );
}

export function MvpBoardView() {
  return (
    <PlaceholderView
      title="MVP Board"
      subtitle="Future planning and delivery dashboard."
      points={[
        "Define initiative, sprint, and outcome metrics.",
        "Track tasks by opportunity and model-driven recommendations.",
        "Designed as a separate module to keep expansion clean.",
      ]}
    />
  );
}

export function ResearchToolsView() {
  return (
    <PlaceholderView
      title="Research Toolkit"
      subtitle="Future demand interviews and opportunity probes."
      points={[
        "Generate interview plans from core assumptions.",
        "Run structured question trees and transcript summarization.",
        "Feed evidence back into opportunity confidence.",
      ]}
    />
  );
}

export function CommunityView() {
  return (
    <PlaceholderView
      title="Community"
      subtitle="Future collaborative channel for opportunity validation."
      points={[
        "Share sanitized opportunity briefs.",
        "Collect external feedback and benchmark discussions.",
        "Keep private/public boundaries explicit for trust.",
      ]}
    />
  );
}
