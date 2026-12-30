# ai-configs

Backup das minhas configs de IA do notebook antigo: skills, agents, subagents, commands e settings do Kiro CLI, do OpenCode e do Claude Code.

## Restaurar no PC novo

```powershell
git clone https://github.com/matheuspfernandesdev/ai-configs.git C:\binaryten-git\ai-configs
cd C:\binaryten-git\ai-configs
.\restore.ps1 -WhatIf   # confere o que vai ser feito
.\restore.ps1           # OpenCode + Claude + ~/.agents + npm install
.\restore.ps1 -Kiro     # se quiser o Kiro também
```

O `restore.ps1`:
- copia cada pasta para o caminho original e faz backup do que já existir em `~\.ai-configs-backup\<data-hora>`;
- recria as junctions de `~\.claude\skills` apontando para `~\.agents\skills`;
- roda `npm install` em `~\.config\opencode` e `~\.opencode` (precisa do Node.js);
- com `-Kiro`, troca `C:\Users\matheus.pires` pelo home do PC novo nos arquivos do Kiro que têm o caminho escrito por extenso.

Depois: login no OpenCode (`opencode auth login`) e no Claude Code. O plugin Postman do Claude se reinstala com `/plugin marketplace add anthropics/claude-plugins-official` e `/plugin install postman@claude-plugins-official`.

## O que tem aqui

| Pasta do repo | Destino | Conteúdo |
|---|---|---|
| `opencode/config` | `~\.config\opencode` | `AGENTS.md` (regras globais), `opencode.jsonc`, `cli.json`, `package.json`, 5 agents, 7 commands, 11 skills |
| `opencode/dot-opencode` | `~\.opencode` | skill `planejamento` e `package.json` do plugin |
| `agents` | `~\.agents` | 12 skills e o `.skill-lock.json` (repositório de origem de cada skill instalada via `npx skills`) |
| `claude` | `~\.claude` | `settings.json` (hooks de tokens), `memory/`, `plans/`, `plugins/` (só referência, o restore não copia) |
| `kiro` | `~\.kiro` | 7 agents, 68 skills, `settings/` (`cli.json`, `mcp.json`, `permissions.yaml`, tema), `video-workflow/`, `landingpage-workflow/` |

### OpenCode
- **Agents:** implement-all-prd, implementer, rf-implementer, rf-loop-reviewer, rf-reviewer
- **Commands:** create-worktree, delete-worktree, impeccable, implement-all-prd, implement-rf, review-branch, review
- **Skills:** architecture-design, bug-analysis, code-from-md, frontend-design, generate-codebase-docs, generate-dev-scope, impeccable, plan-tests, planejamento-dev, po-generate-brief, prd-development, planejamento

### ~/.agents (usadas pelo Claude Code e pelo Kiro via junction)
archify, bootstrap, code-review, dotnet-backend-patterns, find-skills, grill-me, grilling, llc-rpa-turn-to-apibot, llc-rpa-uipathbot-to-pythonbot, prototype, sql-optimization, web-design-guidelines

O Claude Code usava 8 delas: bootstrap, code-review, dotnet-backend-patterns, grill-me, grilling, prototype, sql-optimization, web-design-guidelines.

### Kiro
- **Agents:** liberado (agente padrão), pr-reviewer ([mapa](docs/pr-reviewer.md)), landing-page-maker, landingpage-maker-2.0, video-director, video-producer, video-plan-reviewer
- **Skills feitas por mim ou sem origem no lock:** architecture-design, brag, create-worktree, delete-worktree, hyperframes, hyperframes-cli, hyperframes-registry, implement-all-prd, implement-rf, landingpage-grilling, llc-rpa-turn-to-apibot, llc-rpa-uipathbot-to-pythonbot, media-use, mermaid-diagram, review, review-branch, video-planning, video-writers-room
- **Skills de terceiros (origem no `agents/.skill-lock.json`):** animate, animation-*, apple-design, ask-emil, ask-sonner, break-ui, build-design-system, choreograph, component-docs, design-system-boss, design-taste-frontend, dimensional-drawing*, emil-design-eng, find-animation-opportunities, frontend-design, gestures, impeccable, improve-animations, learn-taste, make-font, make-logo, make-motion, migrate-design-system, mobile-native, oil-ui, pick-ui-library, prototype, remove-animations, review-animations, stageshow, threejs-*, token-mapping, ui-review, web-design-guidelines
- **video-workflow:** prompts e ferramentas `.mjs` dos agents de vídeo, incluindo o hook `tools/hooks/guard-paid-apis.mjs`.
- **landingpage-workflow:** prompt e checker do landingpage-maker-2.0.

## Ficou de fora de propósito
- Skills, steering e planos do Claude ligados a trabalho (são da empresa ou de clientes).
- Sessões, logs, históricos e credenciais de Kiro, OpenCode e Claude.
- `node_modules`, arquivos `.bak` e `~\.config\opencode\service.json` (tem senha).
- Segredos: `ADO_MCP_AUTH_TOKEN` (PAT do MCP do Azure DevOps) e `OPENROUTER_VIDEO_API_KEY` não foram salvos. Sem eles, o pr-reviewer não acessa o Azure DevOps e os agents de vídeo não usam geração paga.

## Observações
- A organização do Azure DevOps aparece como `<org>` em `kiro/settings/mcp.json`, `kiro/agents/liberado.json` e `kiro/agents/pr-reviewer.json`. Troque pelo nome real antes de usar.
- O segundo hook `Stop` do `claude/settings.json` grava em `C:\Temp\claude_hook_debug.txt`. Crie a pasta `C:\Temp` ou remova o hook.
- `kiro/settings/permissions.yaml` libera shell e leitura para tudo. Revise antes de usar.
