---
name: feedback-skill-refinamento
description: O skill de refinamento de tasks deve retornar apenas o texto da análise formal, sem sair do modo de planejamento ou tentar implementar.
metadata:
  type: feedback
---

Ao usar o skill de "Refinamento e Formalização de Tasks Individuais de TI", o usuário quer apenas o texto da análise refinada (Etapa 2) como output. Não deve haver chamada de ExitPlanMode nem tentativa de implementação.

**Why:** O skill é de análise, não de implementação. O produto final é o texto formal da task, não código.

**How to apply:** Após o levantamento de gaps e perguntas ao usuário (Etapa 1), gerar e exibir o texto formal diretamente na resposta. Não usar ExitPlanMode. Não implementar nada.
