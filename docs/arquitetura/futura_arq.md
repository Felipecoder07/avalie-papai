# Arquitetura do Arenix

## Arquitetura escolhida para a futura migração

Em 7 de dezembro de 2026, escolhemos como alvo um monólito modular Node.js/Express com dois frontends e SQLite em volume persistente. A implementação está planejada para uma etapa futura. O diagrama é a referência para essa evolução.

![Arquitetura-alvo do Arenix com os módulos de identidade, agenda, pagamentos de reservas e faturamento SaaS](arenix-modulos.png)

[Ampliar a visão geral em SVG](arenix-modulos.svg) · [Consultar as dependências e editar o modelo UML](arenix-modulos.puml)

### Por que esse desenho atende ao sistema

Uma reserva envolve disponibilidade, ocupação da quadra e recebimento. No mesmo backend, a Agenda pode validar o intervalo e ocupar o horário em uma única transação. Pagamentos pode registrar um crédito e solicitar à Agenda a atualização da reserva de forma atômica. As chamadas ao Mercado Pago acontecem fora dessas transações, para que a demora do provedor não segure a escrita da agenda.

O Arenix movimenta dinheiro em dois contextos. O atleta paga à arena por uma reserva, e a arena paga à plataforma pela assinatura. Cada módulo financeiro controla suas próprias cobranças, credenciais e regras de liquidação. Webhook e conciliação reutilizam a mesma operação idempotente de cada módulo. Assim, uma confirmação repetida gera um único lançamento no contexto correto.

Cada arena é um tenant, enquanto um atleta pode ter vínculos com várias arenas. Identidade e acesso determina as permissões da sessão. A Agenda verifica se os recursos pertencem à arena e o banco reforça essa relação. Esses limites permitem evoluir painel e portal usando as mesmas regras.

Uma instância com SQLite aproveita o armazenamento e o modelo transacional já usados pelo sistema. A adequação dessa escolha depende da carga e do tempo de recuperação exigido. Contenção de escrita medida no pico ou necessidade de manter o serviço ativo após a perda da instância justificam reavaliar a topologia.

### Como verificar a migração

- **Reservas e isolamento.** Duas solicitações concorrentes pelo mesmo horário produzem uma reserva. O banco rejeita referências entre arenas incompatíveis.
- **Recuperação financeira.** Uma tentativa sobrevive a um reinício. Com mais de 100 cobranças pendentes, todas voltam a ser consultadas. Webhook e conciliação simultâneos produzem um único crédito.
- **Portal e prontidão.** A rota pública da arena abre o portal do atleta nos modelos de deploy suportados. O serviço só sinaliza prontidão depois de validar o banco e a versão do esquema.
- **Operação.** A expiração considera pagamentos em andamento e funciona sem visitas ao portal. Um ensaio de restauração recupera banco, uploads e acesso às credenciais cifradas, com o tempo de recuperação registrado.

## Arquitetura atual

Revisada em 05/11/2026 a partir do código.

- [Mapa navegável](architecture_map.html): abra localmente no navegador; expanda cada módulo para ver os fontes.
- [Mapa estruturado](architecture_map.json): dependências declaradas e arquivos de referência.

Para atualizar os artefatos após revisar as descrições, execute `node scripts/build-docs-map.cjs`.

O painel gestor e Master está em `frontend`; o portal do atleta em `tela cliente`. A API usa sessões por cookies e CSRF, com persistência SQLite configurável. O mapa anterior foi preservado no histórico e não descreve o estado atual.
