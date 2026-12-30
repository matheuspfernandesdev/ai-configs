#!/usr/bin/env node
// PreToolUse guard for the video agents (hook declared in each agent's "hooks" in ~/.kiro/agents/video-*.json).
// Blocks tool calls that reach paid media APIs directly or read API keys.
// Paid calls go only through tools/generate.mjs, which checks the plan approval and the budget.
// Documentation pages stay readable. Exit 0 = allow (prints nothing). Exit 2 = block; stderr goes to the agent.
import { readFileSync } from "node:fs";

const SHELL_TOOLS = /^(execute_pwsh|execute_bash|run_command|shell|execute_cmd)$/i;

// Any tool: the API endpoints themselves.
const API_RULES = [
  { test: /openrouter\.ai\/api\b/i, why: "chamada direta a API do OpenRouter" },
  { test: /\b(api|api2|upload)\.heygen\.com\b/i, why: "chamada direta a API da HeyGen" },
];

// Shell only: reading secrets or reaching the providers from a command line.
const SHELL_RULES = [
  { test: /openrouter\.ai|heygen\.(com|ai)\b/i, why: "acesso direto ao OpenRouter ou a HeyGen pela linha de comando" },
  {
    test: /OPENROUTER_[A-Z_]*KEY|HEYGEN_(API_KEY|ACCESS_TOKEN)|ELEVENLABS_API_KEY|GEMINI_API_KEY|GOOGLE_API_KEY/,
    why: "acesso a chave de API",
  },
  { test: /\$env:[A-Za-z0-9_]*(KEY|TOKEN|SECRET)/i, why: "leitura de chave pelo ambiente" },
  { test: /\b(Get-ChildItem|gci|dir|ls|Get-Item|gi|Get-Content|gc|cat|type)\s+(-Path\s+|-LiteralPath\s+)?['"]?env:/i, why: "listagem das variaveis de ambiente" },
  { test: /\[(System\.)?Environment\]::GetEnvironmentVariables?\b/i, why: "leitura das variaveis de ambiente" },
  { test: /\b(printenv|Get-ItemProperty\b[^|;\n]*HKCU:\\*Environment|reg(\.exe)?\s+query\s+["']?HKCU\\+Environment)/i, why: "leitura das variaveis de ambiente" },
  { test: /^\s*(set|env)\s*$/im, why: "listagem das variaveis de ambiente" },
  { test: /\bprocess\.env\b|\bos\.environ\b|\bgetenv\s*\(/, why: "leitura das variaveis de ambiente em script" },
];

let event;
try {
  event = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0); // No readable event: the permission rules still apply.
}

const toolName = String(event?.tool_name ?? event?.toolName ?? "");
const input = event?.tool_input ?? event?.toolInput ?? event;

/** Every string inside the tool input, unescaped, so patterns see the real text. */
const strings = [];
const collect = (value) => {
  if (typeof value === "string") strings.push(value);
  else if (Array.isArray(value)) value.forEach(collect);
  else if (value && typeof value === "object") Object.values(value).forEach(collect);
};
collect(input);
const text = strings.join("\n");

// A shell command is recognised by its tool name or, when the name is missing, by a `command` field.
const isShell = SHELL_TOOLS.test(toolName) || (!toolName && typeof input?.command === "string");
const rules = isShell ? [...API_RULES, ...SHELL_RULES] : API_RULES;

for (const rule of rules) {
  if (rule.test.test(text)) {
    console.error(
      `Bloqueado pelo hook guard-paid-apis: ${rule.why}. ` +
        "Geracao paga passa so por node tools/generate.mjs, que confere a aprovacao do plano e o teto de custo. " +
        "Para saber se a chave existe e quanto credito resta, rode node tools/generate.mjs key.",
    );
    process.exit(2);
  }
}
process.exit(0);
