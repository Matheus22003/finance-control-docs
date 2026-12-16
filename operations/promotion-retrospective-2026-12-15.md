# Retrospectiva e processo de promoção do runtime

**Data:** 2026-12-15/16  
**Escopo:** promoção conjunta do BFF, Finance Service e Debt Service no ZimaOS  
**Estado desta retrospectiva:** proposta operacional; não executa promoção nem altera o host

## Resumo executivo

O ensaio isolado r4 passou a ida dos três digests `main` e o retorno aos três
digests produtivos, com saúde, leituras permitidas e dados isolados preservados.
A produção, porém, continua **NO-GO**: a barreira do worker só foi demonstrada
desconectando o BFF isolado do banco, e o executor restrito ainda não aplica nem
retorna os três serviços usando exclusivamente o staging protegido.

O problema principal não foi uma única falha técnica. Foi a falta de um contrato
único entre endereço, staging, preflight, executor, evidência e continuidade da
tarefa. A próxima subida deve ser dirigida por um manifesto imutável, não por
comandos montados durante a janela.

## O que travou e o aprendizado

| Ocorrência | Impacto observado | Aprendizado | Controle permanente |
|---|---|---|---|
| IP LAN mudou depois de uma queda | O caminho SSH deixou de ser previsível e a operação perdeu tempo antes de começar | Endereço de operação é uma dependência do release | Reserva DHCP, nome DNS local estável, teste de resolução/SSH no início do preflight e registro do endereço observado |
| Instalador usou destino inexistente | A transferência falhou antes da instalação, com diagnóstico tardio | Upload e instalação são fases distintas | Criar e validar o diretório temporário, enviar, comparar checksum, validar permissões e só então executar |
| Validação de ancestrais bloqueou `/DATA/AppData` | O status e as ações de mudança ficaram misturados; relaxar a validação seria inseguro | Confiança do caminho deve ser um gate explícito | Staging root-only dedicado, ancestrais verificados antes da janela, `status` somente leitura separado de ações mutáveis |
| Staging não materializou o Caddyfile | O Compose referenciava um bind que não tinha sido copiado e verificado | Todo arquivo referenciado precisa estar no manifesto | Manifesto com `.env`, Compose, Caddyfile e hashes; cópia atômica; `compose config` e validação do bind antes de qualquer `up` |
| Worker não possui pausa nativa | Bloquear SMTP não impede claim, lease, tentativa ou retry da outbox | Egress bloqueado não equivale a fila congelada | Barreira fail-closed que preserve o BFF funcional, impeça claim e sobreviva a restart; comparação de todas as colunas da outbox |
| Executor divergiu do staging | O staging protegido estava válido, mas o dispatcher apontava para outro caminho e não tinha promoção/rollback conjunto | Configuração e executor precisam consumir a mesma fonte | Executor root-only recebe apenas `release_id`/manifesto validado, fixa seis digests e rejeita tags, caminhos livres e dependências implícitas |
| Tarefas cancelaram ou morreram na fila | O trabalho foi retomado várias vezes, com risco de repetir efeitos ou perder o ponto exato | Continuidade é parte da segurança operacional | Ledger durável de tarefas, checkpoints, heartbeat, dono, `resume` idempotente e encerramento explícito com motivo |
| Harness e probes tiveram erros próprios | Diagnósticos de formato, digest e restore consumiram ciclos antes do ensaio útil | O preflight precisa testar seus próprios instrumentos | Testes unitários do harness, fixtures sanitizadas, validação de schema e execução em modo sem mutação antes do ensaio |

## Baseline, impacto e causas verificadas

O baseline quantitativo desta janela é incompleto: os registros disponíveis não
medem duração total, tempo por fase, tempo de espera, retrabalho ou taxa histórica
de falha. Não há base para declarar economia de tempo ou melhoria percentual.
No próximo ensaio, registrar `started_at_utc`, `ended_at_utc` e duração de cada
gate, espera, retomada e retrabalho no ledger da tarefa.

Fatos observados nesta execução:

- A troca do IP LAN após uma queda invalidou o endereço operacional que se esperava
  reutilizar; não havia reserva/nome estável demonstrado.
- O destino de upload do instalador não existia, então a transferência falhou antes
  da instalação.
- A verificação de ancestrais rejeitou o caminho usado; o dispatcher disponível
  apontava para `/DATA/AppData/finance-control`, não para o staging protegido.
- O staging protegido não continha Caddyfile materializado e validado.
- O worker não oferece pausa nativa no candidato Production. No r4, a barreira
  preservou a outbox após 30 falhas pré-claim e restart, mas o BFF isolado estava
  desconectado do banco e sua inicialização foi pulada.
- O ensaio isolado r4 completou ida e retorno dos três serviços. Isso não comprova
  que o executor atual promova/retorne os serviços nem que a ativação seja segura.
- O preflight produtivo completo e smoke autenticado pós-troca não ocorreram;
  nenhum digest candidato foi aplicado e nenhuma mudança produtiva foi feita.

As causas diretamente verificadas são dependências sem endereço estável, destino
de transferência não preparado, divergência entre staging validado e dispatcher,
artefato de configuração ausente no staging e falta de pausa funcional do worker.
Para cancelamentos e tarefas abandonadas, a evidência confirma perda de
continuidade/checkpoint; não identifica uma causa única de infraestrutura ou
responsável individual. O padrão sistêmico confirmado é não haver um contrato
executável comum que vincule manifesto, staging, executor, evidências e retomada.

## Ações, responsáveis e indicadores

| Ação | Responsável funcional | Evidência de conclusão | Indicador |
|---|---|---|---|
| Reserva DHCP e DNS local, com teste de resolução e SSH no preflight | Infra/Operações | Configuração aprovada e relatório sanitizado do teste | execuções com acesso estável / execuções iniciadas |
| Manifesto e staging root-only checksum-pinned, incluindo todos os arquivos referenciados | Infra/Release | Manifesto, hashes, auditoria dos ancestrais e `compose config` | releases sem divergência de hash; bloqueios por staging incompleto |
| Implementar e qualificar executor restrito de ida/retorno e retomada idempotente | Infra/Release | Roundtrip isolado e relatório de testes do executor | etapas retomadas sem duplicação; rollback conjunto concluído |
| Provar contenção funcional pré-claim com BFF e banco funcionais | Backend | Teste de receptor sintético, restart e igualdade integral da outbox | claims/entregas aceitos sob barreira (meta: zero); colunas alteradas (meta: zero) |
| Ledger durável, dono, heartbeat, checkpoint e reconciliação antes de retomar | Coordenação da release | Histórico de estados e checkpoints por `task_id` | tarefas sem dono/checkpoint; retomadas com efeito duplicado (meta: zero) |
| Revisar gates e pacote sanitizado antes da janela | QA independente | Decisão por gate vinculada a manifesto e evidências | gates sem evidência (meta: zero); divergências detectadas antes da janela |

As metas zero são critérios de aceite, não resultados já medidos. Nomes próprios,
prazos e medições devem ser atribuídos no plano de release; não são inferidos nesta
retrospectiva. Cada ação continua pendente até evidência verificável ser anexada.

## Processo único proposto

```mermaid
flowchart LR
    A[Manifesto da release] --> B[Preflight automatizado]
    B --> C{Todos os gates PASS?}
    C -- não --> N[NO-GO + evidência + checkpoint]
    C -- sim --> D[Executor root-only]
    D --> E[Roundtrip isolado]
    E --> F{Roundtrip e barreira PASS?}
    F -- não --> N
    F -- sim --> G[Janela produtiva congelada]
    G --> H[Promover os 3 digests]
    H --> I[Health + smoke GET allowlisted]
    I --> J{Smoke PASS?}
    J -- não --> K[Rollback pelo mesmo executor]
    J -- sim --> L[Arquivar evidências e encerrar tarefa]
```

### 1. Manifesto único

O release começa com um arquivo sem segredos, versionado fora do ambiente ativo,
contendo:

- `release_id` e commit da mudança;
- três digests candidatos e três digests de retorno;
- hash do Compose, `.env` e Caddyfile protegidos;
- plataforma obrigatória (`linux/amd64` nesta operação);
- nomes do host estável e do projeto Compose;
- política da barreira do worker;
- endpoints de health e GETs permitidos;
- validade, aprovador e caminho dos artefatos de evidência.

O executor nunca recebe uma tag mutável, um caminho arbitrário ou uma variável de
segredo pela linha de comando.

### 2. Preflight automatizado

O preflight gera um pacote sanitizado, por exemplo `preflight-report.json`,
`preflight-log.txt` e `manifest.sha256`, com um resultado por gate:

1. **Endereço e acesso:** hostname/DHCP resolvem, host key confere e acesso de
   leitura funciona; não registrar chaves privadas ou senhas.
2. **Confiança do caminho:** todos os ancestrais são root-owned, não graváveis por
   grupo/outros e sem symlink; staging e executor apontam para o mesmo diretório.
3. **Arquivos protegidos:** cada arquivo do Compose é materializado, tem hash igual
   ao manifesto e o bind é read-only; `docker compose config --quiet` passa.
4. **Imagens:** os seis digests são disponíveis, `linux/amd64`, e o mapa forward/
   return não usa tags mutáveis.
5. **Backup:** o timestamp escolhido tem `verified=true`, checksums, bytes,
   manifest, markers e `restore_integrity=ok` para os três bancos.
6. **Roundtrip isolado:** baseline → candidatos → baseline, health e GETs
   allowlisted 200 em cada fase, sem recriar dependências, volumes ou bancos do
   ambiente alvo.
7. **Worker:** a barreira mantém o BFF funcional, falha fechada antes do claim,
   cobre banco, DNS, IPv4/IPv6 e e-mail, sobrevive a restart e mantém todas as
   colunas da outbox invariáveis.
8. **Operação:** lock exclusivo, rollback pronto, checkpoint gravado e tarefa com
   heartbeat ativo.

Se uma verificação não puder ser observada, o resultado é `NO-GO`, não “pendente
aceitável”.

### 3. Executor restrito reutilizável

Interface proposta, sempre acionada com um `release_id` já validado:

```text
finance-control-admin preflight --release <id>
finance-control-admin promote  --release <id>
finance-control-admin verify   --release <id>
finance-control-admin rollback --release <id>
finance-control-admin resume   --release <id>
```

Regras obrigatórias:

- executar como root por uma entrada sudo fixa e mínima;
- aceitar somente manifestos em diretório root-only pré-configurado;
- validar os hashes novamente antes de cada ação;
- alterar somente BFF, Finance e Debt; nunca Caddy, bancos ou dependências;
- preservar IDs, redes, volumes e configurações fora do escopo;
- registrar antes/depois, digests observados, health, rollback e `production_changed`;
- abortar em caso de dúvida e tornar cada etapa repetível sem duplicar efeitos.

O dispatcher atual de status/writers não é considerado esse executor de promoção.
Não deve ser usado para declarar o gate fechado.

## Critérios objetivos de PASS e NO-GO

| Gate | PASS somente quando | NO-GO imediato quando |
|---|---|---|
| Acesso | endereço estável, resolução e acesso verificados | IP mudou sem reserva, host key divergente ou acesso não reproduzível |
| Configuração | hashes de todos os arquivos iguais, confiança dos ancestrais válida e Compose válido | arquivo ausente, hash diferente, bind inseguro ou caminho divergente |
| Artefatos | seis digests exactos, plataforma correta e imagens disponíveis | tag mutável, digest ausente ou plataforma diferente |
| Backup | restore e integridade dos três bancos comprovados no mesmo conjunto | somente marker, checksum parcial ou restore não observado |
| Worker | BFF funcional, zero claim/mutação/entrega aceita antes e depois de restart | somente SMTP bloqueado, banco desconectado com inicialização pulada ou campo alterado |
| Roundtrip | ida e retorno pelo próprio executor, health/read smoke 200 e recursos preservados | ensaio feito por outro caminho, dependência recriada ou retorno incompleto |
| Operação | lock, checkpoint, rollback e evidência sanitizada prontos | ação manual não registrada, tarefa sem heartbeat ou rollback não executável |
| Promoção | todos os gates anteriores PASS e aprovação condicional ainda válida | qualquer gate desconhecido, contraditório ou apenas alegado |

Um PASS de staging ou de laboratório não promove automaticamente produção. O
preflight precisa provar o caminho que será realmente usado.

## Continuidade e endereço estável

- Reservar o endereço do ZimaOS no DHCP e usar um nome DNS local como endereço
  principal; manter o IP apenas como dado de diagnóstico.
- O primeiro passo de cada execução verifica DNS, SSH, host key, horário e espaço,
  e grava somente resultados sanitizados.
- Cada tarefa possui `task_id`, estado (`queued`, `running`, `blocked`, `done`),
  checkpoint e último heartbeat. Um worker de coordenação retoma `blocked` sem
  repetir uma etapa marcada como concluída.
- A janela expira por tempo, não por silêncio: ao expirar, congela novas ações,
  salva o checkpoint e publica o motivo. Não deixar a fila depender da permanência
  de uma conversa.

## Próximas ações

1. Implementar o manifesto e o executor root-only no repositório de infra.
2. Implementar a barreira do worker com BFF funcional e teste de restart.
3. Automatizar o pacote sanitizado de evidências e sua validação por QA.
4. Fazer um ensaio completo pelo mesmo executor, sem tocar produção.
5. Só depois repetir o preflight produtivo e decidir a promoção.

Nenhuma senha, token, chave, connection string ou conteúdo de banco deve entrar no
manifesto, nos logs, no vault ou no repositório.

## Contribuição Web Angular: evidência não é intercambiável

Revisão documental em 16/12/2026. Estes critérios complementam o checklist único
de Infra, não criam outra autorização ou uma janela de testes paralela.

### Aprendizados da interface

- Publicação Vercel, integridade do bundle e CI Web verde não comprovam os digests
  backend em produção. A CI Web anteriormente conferida usa serviços `develop`
  por padrão; não se deve reaproveitar esse verde como E2E dos candidatos `main`.
- Hashes de `ngsw.json` provam consistência com o manifesto servido, não atestam
  sozinhos a origem do build. Vincular commit, CI, deployment e bundle à release.
- Um GET não é necessariamente sem escrita: dashboard, summaries gerais, trends e
  budget podem materializar dados. Abrir o Angular autenticado pode chamar essas
  rotas automaticamente; portanto não é um substituto seguro do smoke mínimo.
- Abas antigas e service worker podem servir bundles diferentes. Registrar a
  versão realmente usada no teste, sem presumir que publicar atualizou cada aba.
- Recuperação funcional de sessão/hub não explica os seis 504 históricos. Preservar
  a evidência e os limites, sem transformar recuperação em correção causal.

### Gate Web no mesmo relatório da release

| Etapa | Evidência e PASS | NO-GO para o aceite correspondente |
|---|---|---|
| Publicação estática | Commit esperado, CI/deployment associados e arquivos do manifesto com HTTP 200 e hashes iguais | Bundle inesperado, arquivo ausente ou divergência de hashes |
| Integração isolada | Mesmo frontend e três digests exatos do manifesto; relatório registra referências realmente resolvidas | Apenas defaults `develop`, tags mutáveis ou E2E de outro conjunto |
| Smoke mínimo pós-troca | Infra registra digests observados e health individual; JWT efêmero só em memória; somente rotas autorizadas abaixo retornam 200 | Health público isolado, 401 sem sessão ou login antigo usado como prova de smoke |
| Regressão Angular | Após liberação explícita dos fluxos com possíveis escritas, verificar sessão multiaba, refresh/logout e restauração de rotas, registrando bundle e service worker de cada aba | Navegar autenticado durante contenção sem auditoria das chamadas automáticas |

Smoke mínimo: `/health`, `GET /api/v1/finance/recurring-transactions`,
`GET /api/v1/debts/summary` e, opcionalmente, `GET /api/v1/finance/goals`.
Não usar dashboard, summary geral, trends ou budget. Autenticação/provisionamento
é uma etapa separada com efeitos próprios; não cadastrar, reenviar e-mail ou
registrar login/refresh como se fossem verificações sem escrita.

Proposta de campos no relatório sanitizado: `release_id`, `observed_at_utc`,
`phase`, `frontend_commit`, `bundle`, `ci_reference`, `resolved_service_digests`,
`gate`, `result` e `evidence_reference`. Para smoke registrar rota, método e status,
sem Authorization, cookies, JWT, respostas financeiras ou estado de autenticação
do navegador. Artefatos de navegador só entram após sanitização.

Esses campos e gates ainda precisam ser implementados na automação. Este adendo
não reexecuta testes nem fecha a promoção: executor protegido e barreira funcional
do worker continuam pendentes. O encerramento operacional futuro deve acrescentar
o desfecho da janela, inclusive duração medida, rollback utilizado e gates que
falharam.

## Contribuição Backend: qualificar o controle antes da janela

Revisão documental em 16/12/2026. Complementa a fonte única e o checklist de
Infra; não implementa uma pausa, não troca candidatos e não fecha a promoção.

### Aprendizados específicos e prevenção

| Constatação | Risco | Prevenção proposta e prova necessária |
|---|---|---|
| O worker grava claim, tentativa e lease antes do envio | Bloquear SMTP ou Brevo pode consumir a fila sem entregar | Qualificar o controle antes do claim; receptor sintético sem entregas e comparação integral da outbox antes/depois/restart |
| O candidato BFF não tem pausa nativa em Production | Descobrir isso na janela força contenções improvisadas | Incluir controle de consumidores no aceite de release; projetar pausa nativa persistente e observável para futuras imagens, com testes em Production |
| `/health` não verifica o banco BFF | Processo saudável pode esconder indisponibilidade funcional | Separar liveness (processo vivo), readiness (dependências necessárias disponíveis) e smoke autenticado; declarar explicitamente o que cada teste comprova |
| Inicialização pode migrar banco ou criar contas demo | Startup não é operação somente leitura | Auditar inicializadores, migrations e jobs dos três serviços antes da janela; não usar `Testing` ou skip-init como prova de funcionamento normal |
| JWT do smoke não tem escopo somente leitura implementado | Acrescentar `scope=read` não limita a credencial | Cliente com allowlist externa de método/rota; chave e token apenas em memória; negativos de autenticação e expiração testados em isolamento |
| Rollback de imagem não desfaz banco nem entrega aceita | Repetir ou resetar lease pode duplicar um envio | Verificar compatibilidade de schema nos dois sentidos e reconciliar operações em voo; não editar filas para esconder um resultado incerto |

Uma futura pausa deve impedir novas capturas desde o startup, informar seu estado
efetivo e permitir observar o término das operações já em voo. Solicitar pausa não
equivale a fila parada. A perda da configuração de manutenção deve recusar a
ativação do consumidor, não liberá-lo silenciosamente. Reabrir consumo é uma etapa
explícita, nunca efeito colateral da limpeza do smoke ou do rollback.

**Esta pausa é proposta, não existe no candidato atual.** Se sua implementação
gerar nova imagem, registrar novo digest e requalificar a composição; não atribuir
os resultados r4 ao binário novo. A abrangência da aprovação deve ser conferida se
o conjunto aprovado mudar.

### Evidências e retomada sem repetir trabalho

- Associar cada gate ao manifesto, configuração, executor, ambiente efetivo e
  política de consumidores. Mudança nesses itens invalida os gates afetados;
  evidência de outra composição ou fase não os substitui.
- Preflight somente leitura coleta e valida evidências. Pull, preparo de fixtures,
  ensaio, parada e troca são fases mutáveis distintas e registradas, não ações
  escondidas dentro do comando de diagnóstico.
- Reutilizar o backup já verificado enquanto atender à política de validade e ao
  gate exigido. Não refazer dump/restore apenas porque um revisor ainda não leu o
  relatório. Backup pós-corte e retorno de novas escritas continuam gates próprios.
- Uma tarefa bloqueada precisa registrar responsável, dependência, próxima ação
  e checkpoint. Retomada reconcilia o estado observado antes de repetir efeitos.
  Heartbeat ausente gera diagnóstico, não autorização para promover. Cancelamento
  explícito do usuário impede retomada automática.
- Na contingência de modelo do Canal, após falha inicial fazer até três novas
  tentativas no mesmo modelo, conferindo efeitos antes de cada uma. Não repetir
  ação de resultado incerto nem trocar o modelo sem o registro exigido.

### Fechamento deste ciclo ainda pendente

Os sete entraves e o baseline quantitativo indisponível estão registrados na
retrospectiva geral. O roundtrip r4 é PASS isolado, mas a produção permanece NO-GO
pelos dois gates: executor preso ao staging protegido e barreira funcional/persistente
antes do claim. O encerramento operacional futuro deve incluir tempos medidos por
fase, esperas e retrabalho, relatório final do preflight, digests observados, smoke
e eventual rollback. Não há duração total ou ganho de tempo comprovado para declarar.

Fontes: `PARECER-WORKER-JWT.md`, `PARECER-BACKEND-PREFLIGHT-R4.md`,
`joint-rehearsal-r4-evidence.json` e `preflight-review-20261215.json`, conforme
os pareceres registrados no Canal e na nota operacional do vault. Nenhum código,
contrato público, migration ou recurso produtivo foi alterado nesta revisão.

