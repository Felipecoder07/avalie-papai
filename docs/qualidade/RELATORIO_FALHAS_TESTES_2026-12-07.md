# Relatório de falhas nos testes do Arenix

Em 7 de dezembro de 2026, 796 dos 800 testes passaram na revisão `5552ec7`. Três falhas apontam para o mesmo problema na seleção do link do Portal do Cliente. A quarta vem de uma data vencida usada no teste de agendamento com Pix. O diagnóstico local identifica onde corrigir cada caso e quais comportamentos validar antes de aprovar a mudança.

## Resultado da execução

| Suíte | Total | Passaram | Falharam |
| --- | ---: | ---: | ---: |
| Backend | 597 | 596 | 1 |
| Frontend administrativo | 168 | 165 | 3 |
| Tela do cliente | 35 | 35 | 0 |
| **Total** | **800** | **796** | **4** |

Execução local em Windows com Node.js 24.15.0. As suítes foram executadas individualmente para obter todos os resultados mesmo após a falha do backend. O total do backend reúne 596 casos da execução principal e um caso do painel master executado em separado.

## Portal do Cliente mostra o link de outra arena

**Diagnóstico para revisão.** As três falhas expõem um comportamento da funcionalidade. Se a regra for compartilhar a arena da sessão atual, a correção pertence ao frontend. Os testes reproduzem o comportamento com valores distintos para a arena autenticada e a armazenada no navegador.

| Cenário | Esperado | Observado |
| --- | --- | --- |
| Conta atual com slug na sessão e uma arena antiga no armazenamento | Exibir `/arena/conta-atual` enquanto a API responde | Exibe `/arena/conta-antiga` |
| Sessão sem slug e consulta da arena malsucedida | Manter o link vazio | Exibe `/arena/conta-antiga` |
| Abertura do botão Portal do Cliente no painel | Exibir o link `/arena/arena-atual` | Exibe `/arena/arena-antiga` e falha antes de testar as ações de compartilhamento |

Casos registrados em `frontend/tests/ArenaPortal.test.tsx` nas linhas 20 e 31 e em `frontend/tests/ArenaPortalButton.test.tsx` na linha 21. A execução completa do frontend com outro pool de workers apresentou as mesmas três falhas. O teste do botão também falhou quando executado isoladamente.

### Lógica atual e impacto

1. `useArenaPortal` lê a sessão e usa as chaves globais `arena_slug` e `arena_nome` como valores de reserva quando faltam dados na sessão. A limpeza local remove os dados de sessão, mas essas duas chaves ficam no navegador. `frontend/src/hooks/useArenaPortal.ts` nas linhas 8 a 16 e `frontend/src/utils/apiFetch.ts` na linha 26.
2. O efeito lê essas chaves de novo e pode sobrescrever o slug e o nome já obtidos da sessão antes de `GET /api/arenas/minha` responder. Uma resposta bem-sucedida com slug atualiza o link. Se a consulta falhar, o valor antigo pode persistir. `frontend/src/hooks/useArenaPortal.ts` nas linhas 18 a 41.
3. Copiar, abrir o portal e compartilhar pelo WhatsApp usam a mesma URL exibida. Assim, o link incorreto pode ser divulgado antes da resposta da API. O teste confirma a URL exibida, e o uso desse valor pelas três ações decorre da leitura do componente. `frontend/src/components/ArenaPortalButton.tsx` nas linhas 30 a 41 e 59 a 66.

### Opções e critérios para decidir

| Opção | Comportamento e custo |
| --- | --- |
| Usar a sessão atual e atualizar com a API | Mostra o link de imediato se a sessão já contém o slug. Quando esse dado falta, aguarda a API. Exige descartar respostas de consultas iniciadas durante uma sessão anterior. |
| Aguardar confirmação da API em todas as aberturas | Usa os dados mais recentes, mas a disponibilidade do link passa a depender da resposta e da permissão `arena.manage`. É preciso verificar os perfis que exibem o botão. |
| Usar cache por arena | Permite reaproveitar dados após a identificação da arena atual. Exige associar cada entrada ao identificador da arena e tratar a expiração de slugs renomeados. |

A primeira opção preserva o acesso imediato para sessões que já têm slug e elimina a leitura do cache global para preencher o link. A API já busca a arena pelo `tenant_id` da sessão autenticada e retorna seu identificador, nome e slug. Revisar a disponibilidade do botão para cada perfil e a regra de atualização do link após um renomeio antes de escolher a implementação. `backend/src/routes/arenasRoutes.js` e `backend/src/controllers/arenasController.js` na linha 6.

**Aceite.** Com cache antigo e API lenta, o link abre, copia e compartilha a arena da sessão atual. Sem slug na sessão e com falha da API, as ações ficam indisponíveis. Uma resposta válida da arena atual atualiza nome e link. A troca de conta durante uma consulta mantém o link da nova sessão mesmo se a resposta anterior chegar depois.

## Agendamento de dois horários com Pix unificado

**Diagnóstico confirmado no teste.** O cenário gera uma data entre 10 e 24 de novembro de 2026 e espera HTTP `201`, duas reservas, total de `R$ 160,00` e código Pix copia e cola. Em 7 de dezembro, todo esse intervalo já havia passado. A resposta foi HTTP `400` com `Horário já encerrou.`. `backend/tests/athlete_auth.test.js` nas linhas 156 a 188.

O serviço valida cada horário no fuso da arena antes de gravar as reservas. Datas anteriores ao dia local e horários já iniciados no dia atual são recusados. Em uma cópia temporária, substituir apenas a data do cenário por uma data três dias à frente fez os 10 casos da suíte passarem, incluindo o Pix unificado com provedor simulado. `backend/src/services/bookingService.js` nas linhas 7 a 15 e 45 a 49.

### Opções e critérios para decidir

- **Data futura calculada no fuso da arena.** Resolve a expiração do dado de teste e permite manter o relógio real. Escolher um dia distinto de outras reservas da suíte para evitar colisões na mesma quadra.
- **Relógio fixo no cenário.** Torna data e resultado reproduzíveis a qualquer momento. O arquivo `backend/tests/arena_timezone.test.js` já usa `vi.useFakeTimers({ toFake: ['Date'] })`. Se esse padrão for adotado no teste de Pix, restaurar o relógio ao fim do caso e conferir efeitos sobre sessão e cobrança simulada.

**Aceite.** O cenário positivo continua exigindo HTTP `201`, duas reservas, total de `R$ 160,00` e código Pix. Um cenário separado de horário passado continua exigindo HTTP `400`, com horário de referência controlado para que a asserção seja executada a qualquer hora do dia. O teste de arena sem Pix também usa uma data fixa vencida e passou nesta execução. Ao revisar os dados da suíte, vale usar data futura nesse caso para deixar a falta de Pix como a condição verificada. `backend/tests/athlete_auth.test.js` nas linhas 228 a 285.

## Execução do navegador do painel master

Na tentativa em paralelo com outra suíte de navegador, o Vite informou que a porta `24678` já estava em uso. O teste avançou pelas telas e falhou na verificação de erros JavaScript com quatro ocorrências de `WebSocket closed without opened.`. Em execução isolada, passou. O teste foi executado a partir de uma cópia temporária com a saída das capturas redirecionada para preservar os arquivos existentes. O resultado isolado entra na contagem. Caso as suítes precisem rodar em paralelo, o ponto a revisar é a configuração do WebSocket do Vite nos testes de navegador. `backend/tests/master_final_browser.test.js` nas linhas 21 a 23 e 134 a 136.
