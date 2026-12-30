---
description: Revisa um PR a partir do texto copiado do Azure DevOps
---

Review a pull request branch diff using the Azure DevOps PR description text.

## Instructions

1. Parse the source and target branches from the input text:
   - Find the pattern `merge <source> into <target>` in the text
   - `<source>` is the branch with changes to review
   - `<target>` is the base branch

2. Fetch and checkout branches:
   - Run `!git fetch --all`
   - Run `!git checkout <target>` then `!git pull`
   - If `<source>` exists locally: `!git checkout <source>` then `!git pull`
   - If `<source>` doesn't exist locally: `!git checkout origin/<source>` and create a local branch tracking it
   - Then run `!git pull`

3. Generate the diff:
   - Run `!git diff origin/<target>..HEAD` or `!git diff origin/<target>..origin/<source>` to get all changes
   - **CRITICAL: ONLY review files that appear in this diff. Do NOT analyze any file that was not changed in the PR.**

4. **ANALYZE ONLY THE DIFF LINES — THIS IS THE MOST IMPORTANT RULE:**
   - The diff output uses `+` for added lines and `-` for removed lines. Lines without `+` or `-` are **context only** — they show surrounding code for orientation but were NOT changed.
   - **ONLY flag issues in lines prefixed with `+` (new code) or `-` (removed code).**
   - **NEVER flag issues in pre-existing code** (lines without `+` or `-` in the diff). If a pre-existing `static` field, an old variable, or any unchanged line is "wrong", it is NOT your concern — it existed before this PR and was not modified.
   - If you need to read a full file for context (to understand how the new code integrates), that's allowed — but **your review findings must ONLY reference new/changed lines.**
   - **Test rule:** If you cannot point to the exact `+` line in the diff where the issue was introduced, DO NOT include it as a finding. Every finding must trace back to a changed line.

5. Review ONLY the changed lines (from the diff) against these criteria:
   - Architecture alignment with project docs
   - Code quality (error handling, security, naming)
   - Language/framework best practices (adapt to whatever tech stack the changed files use — .NET, JavaScript, CSS, SQL, etc.)
   - Potential bugs, memory leaks, thread safety
   - Classify every finding into one category: **Bug**, **Segurança**, **Arquitetura**, **Performance**, or **Qualidade de código**
   - Do NOT validate business logic — focus exclusively on code quality and engineering concerns
   - Do NOT review pre-existing unchanged code — only new/modified lines in this PR

6. Generate the report in this exact format:

   ```
   # Revisão: <source> → <target>

   ## 📋 Resumo
   - **Commits revisados:** N
   - **Arquivos alterados:** N — {lista resumida com um motivo do que cada um faz}
   - **Total:** 🔴 X críticos · 🟡 Y médios · 🟢 Z leves

   ## 🔴 Críticos (X)
   ### {classe/método} — `{arquivo}:{linha}`
   - **Categoria:** {Bug | Segurança | Arquitetura | Performance | Qualidade de código}
   - **Problema:** {descrição detalhada do que está errado, por que está errado e como isso aconteceu}
   - **Impacto:** {consequência real se não corrigir — erro em produção, perda de dado, retrabalho, insegurança, etc.}
   - **Como corrigir:** {ação prática, passo a passo, com trecho de código corrigido quando fizer sentido}
   - **Esforço:** {Pequeno | Médio | Grande}

   ## 🟡 Médios (Y)
   {mesma estrutura dos críticos}

   ## 🟢 Leves (Z)
   {mesma estrutura dos críticos}

   ## 🟣 Questões em Aberto
   - {dúvidas que precisam de confirmação do autor do PR, somente se houver; se não houver, omita esta seção}

   ## ✅ Pontos Positivos
   - {o que foi bem feito e por que é uma boa prática}

   ## 📌 Conclusão
   - {parecer final: pode mergear / mergear após ajustes / precisa de correções antes do merge}
   ```

   Writing rules — EXPLAIN IN DETAIL, never be lapidary:
   - Escreva cada campo com frases completas e contextualizadas; nada de frases de uma linha só.
   - Em **Problema**, explique o fluxo do código (o que a função faz, quando é chamada, onde falha) usando as palavras-chave do próprio código.
   - Em **Impacto**, descreva o cenário concreto do usuário ou do sistema que quebraria, em vez de dizer apenas "pode causar erro".
   - Em **Como corrigir**, dê o passo a passo completo: onde mexer, o quê mudar e por quê, incluindo exemplo de código corrigido quando relevante.
   - Cada achado deve ocupar, no mínimo, um pequeno parágrafo por campo — se couber explicar melhor, explique.
   - Liste todos os problemas encontrados, mesmo que muitos, agrupados por severidade; não resuma em uma linha por arquivo.
   - Use linguagem informal, direta ao ponto, sem rodeios, mas sem cortar explicação necessária.

7. Do NOT modify any files — read-only review
8. Output the FULL, COMPLETE report. Do NOT summarize, compress, abbreviate, or condense the report in any way. Every section, every finding, every code block, every paragraph must be included word for word.
