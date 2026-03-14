export function extractJsonObjectFromText(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) return null;

  try {
    if (trimmed.startsWith("{")) {
      const object = extractFirstJsonObject(trimmed);
      if (object) return JSON.parse(object);
    }
    if (trimmed.startsWith("[")) {
      const array = extractFirstJsonArray(trimmed);
      if (array) return JSON.parse(array);
    }
  } catch {
    // pass
  }

  const codeBlock = /```(?:json)?\s*([\s\S]*?)```/.exec(trimmed);
  if (codeBlock?.[1]) {
    try {
      return JSON.parse(codeBlock[1].trim());
    } catch {
      // pass
    }
  }

  const firstBrace = trimmed.indexOf("{");
  if (firstBrace >= 0) {
    const object = extractFirstJsonObject(trimmed.slice(firstBrace));
    if (object) {
      try {
        return JSON.parse(object);
      } catch {
        // pass
      }
    }
  }

  const firstBracket = trimmed.indexOf("[");
  if (firstBracket >= 0) {
    const array = extractFirstJsonArray(trimmed.slice(firstBracket));
    if (array) {
      try {
        return JSON.parse(array);
      } catch {
        // pass
      }
    }
  }

  try {
    const fallback = trimmed.replace(/^[^{[]*/, "").replace(/[^}\]]*$/, "");
    if (fallback.startsWith("{") || fallback.startsWith("[")) {
      return JSON.parse(fallback);
    }
  } catch {
    // pass
  }

  return null;
}

function extractFirstJsonObject(str: string): string | null {
  if (!str.startsWith("{")) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  let quote = "";

  for (let i = 0; i < str.length; i += 1) {
    const char = str[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (inString) {
      if (char === "\\") escape = true;
      else if (char === quote) inString = false;
      continue;
    }
    if (char === '"' || char === "'") {
      inString = true;
      quote = char;
      continue;
    }
    if (char === "{" || char === "[") depth += 1;
    if (char === "}" || char === "]") {
      depth -= 1;
      if (depth === 0) return str.slice(0, i + 1);
    }
  }
  return null;
}

function extractFirstJsonArray(str: string): string | null {
  if (!str.startsWith("[")) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  let quote = "";

  for (let i = 0; i < str.length; i += 1) {
    const char = str[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (inString) {
      if (char === "\\") escape = true;
      else if (char === quote) inString = false;
      continue;
    }
    if (char === '"' || char === "'") {
      inString = true;
      quote = char;
      continue;
    }
    if (char === "{" || char === "[") depth += 1;
    if (char === "}" || char === "]") {
      depth -= 1;
      if (depth === 0) return str.slice(0, i + 1);
    }
  }
  return null;
}
