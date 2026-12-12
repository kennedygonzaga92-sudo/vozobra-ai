# VozObra AI — Arquitetura Ponta a Ponta

## Regra Financeira Global
- **Taxa da plataforma:** 10% (`0.1`)
- **Repasse líquido ao prestador:** 90% (`0.9`)

## Fluxo do Início ao Fim
1. **Escopo e Estimativa (`estimateEngine.js` -> `/api/estimate` -> `EstimativaEscopoBox.js`)**: classifica o serviço, estima prazo e horas, sugere faixa de valor e calcula 10% / 90%.
2. **Matching (`matchingEngine.js` -> `/api/match` -> `PropostasMatchBox.js`)**: ranqueia prestadores compatíveis por praça, especialidade e disponibilidade.
3. **Negociação Comercial (`negotiationEngine.js` -> `/api/negotiate`)**: avalia proposta do cliente frente à referência do prestador e ao piso líquido.
4. **Confiança e Antifraude (`trustEngine.js` -> `/api/trust`)**: pontua clareza de escopo, localização, valor e histórico.
5. **Radar de Oportunidades (`opportunityEngine.js` -> `/api/opportunities`)**: projeta demanda e ticket médio por região.
6. **Custódia por Marcos (`escrowEngine.js` -> `/api/escrow` -> `FluxoCustodiaBox.js`)**: controla liberação progressiva do repasse de 90% e retenção em custódia.
7. **Reputação e Histórico (`reputationLedgerEngine.js` -> `/api/reputation`)**: atualiza avaliação média e score após conclusão do serviço.
