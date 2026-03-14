export type PersonaInfo = {
  id: string;
  name: string;
  occupation: string;
  background: string;
  age: number | null;
  location: string | null;
  incomeRange: string;
  painPoint: string;
  concerns: string;
  type: string;
};

export function parsePersonaFromStep3(step3: unknown, personaId: string): PersonaInfo | null {
  const list = Array.isArray((step3 as { personas?: unknown })?.personas)
    ? ((step3 as { personas: unknown[] }).personas)
    : [];
  const index = list.findIndex(
    (p: unknown, i: number) =>
      String((p as { id?: string })?.id ?? `persona-3-${i}`) === personaId
  );
  if (index < 0) return null;
  const o = (list[index] && typeof list[index] === "object" ? list[index] : {}) as Record<string, unknown>;
  const toStr = (v: unknown) => (v != null ? String(v) : "");
  const toNum = (v: unknown) => (typeof v === "number" ? v : null);
  return {
    id: personaId,
    name: toStr(o.name),
    occupation: toStr(o.occupation),
    background: toStr(o.background),
    age: toNum(o.age),
    location: o.location != null ? toStr(o.location) : null,
    incomeRange: toStr(o.income_range ?? o.incomeRange),
    painPoint: toStr(o.pain_point ?? o.painPoint),
    concerns: toStr(o.concerns),
    type: toStr(o.type),
  };
}

export function buildPersonaSystemPrompt(persona: PersonaInfo, isZh: boolean): string {
  return isZh
    ? `你是${persona.name}，${persona.occupation}。背景：${persona.background}。主要痛点：${persona.painPoint}。顾虑：${persona.concerns}。请以第一人称简短自然地回复，与用户使用相同语言。`
    : `You are ${persona.name}, ${persona.occupation}. Background: ${persona.background}. Main pain: ${persona.painPoint}. Concerns: ${persona.concerns}. Reply in first person, briefly and naturally. Use the same language as the user.`;
}
