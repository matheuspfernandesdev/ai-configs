# pr-reviewer

Agent do Kiro CLI que revisa Pull Requests do Azure DevOps. Arquivo: [`kiro/agents/pr-reviewer.json`](../kiro/agents/pr-reviewer.json). O prompt completo está no campo `prompt` (cerca de 17 mil caracteres).

## O que faz
Recebe o ID ou o link do PR e devolve um relatório em texto com duas seções: aderência aos requisitos da task e qualidade de código e arquitetura. É somente leitura no repositório. No final, pergunta quais itens viram comentário no PR e só publica depois da escolha.

Deve ser rodado a partir da raiz do repositório onde o PR foi aberto.

## Fluxo (fases do prompt)
0. Resolver o alvo do PR (ID ou link).
1. Buscar os dados do PR pelo MCP do Azure DevOps (branches de origem e alvo).
2. Buscar as tasks e backlogs vinculados.
3. Calcular o diff localmente com `git fetch` e `git diff`, sem alterar nada.
4. Analisar somente as linhas do diff.
5. Montar o relatório:
   - Seção 1, código entregue x requisitos da task: checklist, lacunas com `arquivo:linha`, entregas fora do escopo e veredito de escopo.
   - Seção 2, qualidade: resumo, itens críticos, médios e leves, cobertura de testes e questões em aberto.
6. Perguntar quais itens publicar, revisar o texto dos comentários e publicar pelo subagent `liberado`, uma thread por item, marcando o autor do PR.

## Dependências
| Dependência | Detalhe |
|---|---|
| MCP `azuredevops` | `npx -y @azure-devops/mcp@2.10.0 <org> --authentication envvar`, timeout de 120 s |
| Variável `ADO_MCP_AUTH_TOKEN` | PAT do Azure DevOps lido pelo MCP. **Não foi salvo**: gere um novo se for usar. |
| Subagent `liberado` | Publica os comentários no PR ([`kiro/agents/liberado.json`](../kiro/agents/liberado.json)) |
| Resources | Lê `AGENTS.md` e `README.md` do repositório revisado |
| Modelo | `fallbackModel: auto` |

## Permissões
- **Ferramentas liberadas:** read, write, shell, grep, glob, code, subagent, knowledge, introspect, todo_list, web_fetch, web_search, goal e `@azuredevops/*`.
- **Shell permitido sem perguntar:** comandos de leitura do git (`log`, `show`, `diff`, `blame`, `status`, `rev-parse`, `merge-base`, `fetch`, `remote` etc.) e `Get-ChildItem`, `Get-Content`, `Select-String`, `Select-Object`, `Where-Object`, `Measure-Object`.
- **Shell bloqueado:** tudo que altera o repositório (`push`, `commit`, `add`, `checkout`, `reset`, `merge`, `rebase`, `stash`, `tag`, `worktree`, `git config --global/--local/--system` etc.), remoções (`rm -rf`, `Remove-Item`, `rd /s /q`) e escrita por shell (`Set-Content`, `Add-Content`, `Out-File`).
- **Escrita bloqueada:** `.env*`, `secrets/**`, `*.pem`, `*.key`, `/etc/**`, `C:/Windows/**`, `C:/Program Files/**` e `C:/ProgramData/**`.
- **web_fetch bloqueado:** pastebin e URLs com malware ou exploit.

## Itens relacionados
- Skill `review-branch` (`kiro/skills/review-branch`) e command `review-branch` do OpenCode (`opencode/config/commands/review-branch.md`): revisam o diff de uma branch a partir da descrição do PR colada como argumento, sem MCP.
- Skill `review` e command `review` do OpenCode: revisam o último commit.

## Portar para Claude Code ou Codex
- O prompt pode ir quase igual para um subagent do Claude (`~/.claude/agents/pr-reviewer.md`) ou para um prompt do Codex.
- Configure o MCP `@azure-devops/mcp` no cliente novo com o `ADO_MCP_AUTH_TOKEN`.
- Troque a publicação pelo subagent `liberado` por uma chamada direta ao MCP, ou por um subagent equivalente com permissão de escrita.
- Refaça as regras de shell como allow/deny de `Bash(...)` em `settings.json` (Claude) ou nas regras de sandbox e aprovação do Codex.
