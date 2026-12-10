# Backlog do Admin Master

Planejamento registrado em 7 de dezembro de 2026. Os itens estão abertos. O trabalho parte do painel e da API atuais. O roteiro de aceitação descreve os testes a executar após cada implementação.

## Ordem de implementação

1. Encerrar sessões ao desativar e tornar a recuperação previsível.
2. Acompanhar a ativação da arena e permitir o reenvio do convite.
3. Conciliar mensalidades e diagnosticar bloqueios. Fechar ambos antes de operar a cobrança SaaS no piloto.
4. Corrigir os estados de erro do Dashboard e as métricas.
5. Completar o acompanhamento e o reenvio de comunicados.

## 1. Desativação e recuperação de usuários

**Comportamento esperado.** A tela solicita o estado desejado da conta. Desativar marca a conta como inativa e revoga todas as sessões na mesma transação. Repetir a desativação mantém a conta inativa. Reativar permite um novo login e as sessões antigas continuam revogadas. Registrar a ação e seu responsável na auditoria. Em recuperação, exibir que as sessões serão encerradas ao confirmar a ação. Se o SMTP falhar após a revogação, a tela informa os dois resultados e permite gerar um novo link. A recuperação de Master segue o fluxo pessoal já previsto.

**Teste de aceitação.** Entrar como gestor em dois navegadores. No Master, desativá-lo duas vezes e confirmar que ambas as sessões recebem recusa. Reativar, repetir as requisições com os cookies anteriores e verificar que seguem recusadas. Fazer um novo login e confirmar o acesso. Simular falha no SMTP ao solicitar recuperação e verificar a mensagem, a recusa das sessões e o estado auditado. Restabelecer o SMTP simulado, reenviar e confirmar que somente o link mais recente pode ser usado, uma vez. Em homologação, repetir o envio para uma caixa de teste.

Código de partida em `backend/src/controllers/saasController.js`, `backend/src/services/sessionService.js` e `frontend/src/screens/MasterUsuarios.tsx`.

## 2. Ativação da arena e reenvio de convite

**Comportamento esperado.** No detalhe da arena, mostrar o estado de ativação do responsável, o horário da última tentativa de convite e seu resultado. Distinguir falha, aceitação pelo SMTP e ativação concluída. O botão de reenvio fica disponível enquanto a ativação está pendente. Ele cria um link novo para o mesmo responsável, invalida o anterior e registra o resultado sem recriar arena, usuário ou fatura. Uma tentativa em curso impede envios concorrentes pelo mesmo comando.

**Teste de aceitação.** Cadastrar uma arena com SMTP simulado em falha. Confirmar que arena, responsável e eventual fatura inicial existem uma vez e que a tela mostra ativação pendente e falha no envio. Habilitar o envio, disparar duas solicitações concorrentes e verificar que somente uma tentativa segue para o provedor. Conferir que o link antigo falha e que o novo permite ativar e entrar. Após ativar, verificar que o painel exibe o estado correto e encerra a opção de reenviar convite.

Código de partida em `backend/src/services/arenaRegistrationService.js`, `backend/src/services/recoveryService.js` e `frontend/src/screens/MasterArenaDetalhe.tsx`.

## 3. Conciliação de mensalidades

**Comportamento esperado.** O detalhe da fatura mostra valor, vencimento, estado local, referência do provedor, último estado consultado e horário da próxima tentativa, quando aplicável. Identificar a origem de uma baixa manual no histórico. A ação de consultar o Mercado Pago usa a referência ou a tentativa associada à fatura, com as credenciais do SaaS. A API só liquida quando referência, recebedor, valor e contexto conferem. Webhook, cron e consulta manual passam pela mesma regra idempotente. Falha temporária preserva o estado conhecido e agenda nova tentativa. Divergência fica visível para revisão. A próxima tentativa persiste após reinício, e a seleção do lote permite avançar pelas pendências elegíveis.

**Teste de aceitação.** Criar uma fatura e simular cobrança pendente, indisponibilidade temporária e aprovação. Consultar pelos controles do Master, reiniciar durante a pendência e verificar que a tentativa continua marcada. Ao aprovar, disparar webhook, consulta manual e cron na mesma janela. Confirmar uma única baixa, uma única atualização da vigência e o histórico correspondente. Repetir com valor ou referência divergente e conferir que a fatura permanece aberta com motivo visível. Criar 101 pendências elegíveis e confirmar que a última é consultada mesmo se as demais seguirem pendentes. Conferir também que uma baixa manual não gera novo crédito ao chegar um evento do provedor. Em homologação, comparar uma mensalidade aprovada no provedor com a fatura e a assinatura no Arenix.

Código de partida em `backend/src/services/saasPixService.js`, `backend/src/services/saasSettlementService.js`, `backend/src/jobs/reconciliacaoOutbox.js` e `frontend/src/screens/MasterFinanceiro.tsx`.

## 4. Diagnóstico e liberação de arenas bloqueadas

**Comportamento esperado.** O detalhe exibe motivo, horário e responsável pelo bloqueio. Se houver inadimplência, mostra as faturas que sustentam o bloqueio. A quitação só reativa automaticamente quando a arena está bloqueada por inadimplência e deixou de atender à regra de bloqueio. O bloqueio manual exige liberação explícita pelo Master, com confirmação e auditoria. Registros legados com motivo desconhecido ficam disponíveis para revisão pelo operador.

**Teste de aceitação.** Preparar três arenas com bloqueio manual, inadimplência e motivo legado ausente. Quitar a fatura da primeira e da terceira e verificar que ambas permanecem bloqueadas. Na segunda, quitar uma fatura e manter outra que ainda justifica a inadimplência, confirmando que o bloqueio permanece. Quitar a última e confirmar a reativação. Liberar manualmente a primeira e verificar o responsável e o horário no histórico.

Código de partida em `backend/src/jobs/bloqueioInadimplencia.js`, `backend/src/services/saasSettlementService.js` e `frontend/src/screens/MasterArenaDetalhe.tsx`.

## 5. Dashboard e indicadores

**Comportamento esperado.** Cada consulta encerra o carregamento e apresenta dados, vazio confirmado ou erro com opção de repetir. A recuperação de um painel com falha preserva os dados válidos dos demais. Usar o fuso adotado pelo faturamento para delimitar períodos. Medir churn comercial pelas saídas registradas na janela, com denominador definido pela base no início da janela. Exclusão administrativa e suspensão temporária têm significado próprio. Separar receita recorrente contratada, recebimentos e saldo vencido. Calcular a variação de cada indicador com a mesma definição nos dois períodos. Proposta para os cartões de atividade: contar as reservas do dia, semana ou mês até a data atual, com uma métrica própria caso a operação queira exibir reservas futuras.

**Teste de aceitação.** Simular HTTP 500 em cada endpoint do Dashboard e confirmar que o bloco afetado sai do carregamento, exibe erro e permite recuperar os dados após nova tentativa. Retornar uma lista vazia com HTTP 200 e verificar a mensagem apropriada. Simular uma data de referência com reserva futura, uma arena antiga cancelada no período e uma exclusão administrativa. Conferir os totais esperados e testar a virada de dia no fuso configurado. Usar uma arena em trial, um plano anual, uma fatura vencida e um recebimento estornado para verificar os três valores financeiros e a coerência das variações.

Código de partida em `backend/src/controllers/saasController.js` e `frontend/src/screens/MasterDashboard.tsx`.

## 6. Entregas e reenvio de comunicados

**Comportamento esperado.** Mostrar destinatário, estado e horário da última tentativa. Distinguir aguardando, aceito pelo SMTP, falha confirmada e envio sem confirmação. Permitir reenviar só falhas confirmadas de um comunicado válido. Preservar o histórico e impedir duas tentativas concorrentes para o mesmo destinatário. Uma entrega incerta requer conferência do operador antes de qualquer ação. Cancelar e expirar o comunicado impede novas tentativas.

**Teste de aceitação.** Agendar um e-mail para três destinatários e verificar que nenhum envio ocorre antes do horário. Simular aceitação, falha e interrupção com resultado incerto. Abrir o detalhe e conferir os três estados. Reenviar a falha confirmada e verificar uma única tentativa adicional. Confirmar que as outras entregas mantêm seu histórico. Cancelar ou expirar o comunicado, rodar o agendador e confirmar zero novas tentativas.

Código de partida em `backend/src/services/comunicadoService.js` e `frontend/src/screens/MasterComunicacao.tsx`.

## Registro de aceitação

Para cada item, registrar versão, ambiente, passos executados, resultado e evidência. Usar duas arenas de teste e contas distintas de Master e gestor. Nas jornadas de e-mail e mensalidades, complementar os testes automatizados com a conferência do provedor em homologação. Conferir que uma conta de gestor recebe recusa nas novas ações exclusivas do Master e que nenhuma delas produz alterações. Rodar a validação integrada na versão candidata conforme o [guia de homologação](../qualidade/HOMOLOGACAO.md). As definições propostas para métricas devem ser fechadas com o produto na implementação.
