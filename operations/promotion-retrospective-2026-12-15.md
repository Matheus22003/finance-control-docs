# Retrospectiva e processo de promoÃ§Ã£o do runtime

**Data:** 2026-12-15/16  
**Escopo:** promoÃ§Ã£o conjunta do BFF, Finance Service e Debt Service no ZimaOS  
**Estado desta retrospectiva:** proposta operacional; nÃ£o executa promoÃ§Ã£o nem altera o host

## Resumo executivo

O ensaio isolado r4 passou a ida dos trÃªs digests `main` e o retorno aos trÃªs
digests produtivos, com saÃºde, leituras permitidas e dados isolados preservados.
A produÃ§Ã£o, porÃ©m, continua **NO-GO**: a barreira do worker sÃ³ foi demonstrada
desconectando o BFF isolado do banco, e o executor restrito ainda nÃ£o aplica nem
retorna os trÃªs serviÃ§os usando exclusivamente o staging protegido.

O problema principal nÃ£o foi uma Ãºnica falha tÃ©cnica. Foi a falta de um contrato
Ãºnico entre endereÃ§o, staging, preflight, executor, evidÃªncia e continuidade da
tarefa. A prÃ³xima subida deve ser dirigida por um manifesto imutÃ¡vel, nÃ£o por
comandos montados durante a janela.

## O que travou e o aprendizado

| OcorrÃªncia | Impacto observado | Aprendizado | Controle permanente |
|---|---|---|---|
| IP LAN mudou depois de uma queda | O caminho SSH deixou de ser previsÃ­vel e a operaÃ§Ã£o perdeu tempo antes de comeÃ§ar | EndereÃ§o de operaÃ§Ã£o Ã© uma dependÃªncia do release | Reserva DHCP, nome DNS local estÃ¡vel, teste de resoluÃ§Ã£o/SSH no inÃ­cio do preflight e registro do endereÃ§o observado |
| Instalador usou destino inexistente | A transferÃªncia falhou antes da instalaÃ§Ã£o, com diagnÃ³stico tardio | Upload e instalaÃ§Ã£o sÃ£o fases distintas | Criar e validar o diretÃ³rio temporÃ¡rio, enviar, comparar checksum, validar permissÃµes e sÃ³ entÃ£o executar |
| ValidaÃ§Ã£o de ancestrais bloqueou `/DATA/AppData` | O status e as aÃ§Ãµes de mudanÃ§a ficaram misturados; relaxar a validaÃ§Ã£o seria inseguro | ConfianÃ§a do caminho deve ser um gate explÃ­cito | Staging root-only dedicado, ancestrais verificados antes da janela, `status` somente leitura separado de aÃ§Ãµes mutÃ¡veis |
| Staging nÃ£o materializou o Caddyfile | O Compose referenciava um bind que nÃ£o tinha sido copiado e verificado | Todo arquivo referenciado precisa estar no manifesto | Manifesto com `.env`, Compose, Caddyfile e hashes; cÃ³pia atÃ´mica; `compose config` e validaÃ§Ã£o do bind antes de qualquer `up` |
| Worker nÃ£o possui pausa nativa | Bloquear SMTP nÃ£o impede claim, lease, tentativa ou retry da outbox | Egress bloqueado nÃ£o equivale a fila congelada | Barreira fail-closed que preserve o BFF funcional, impeÃ§a claim e sobreviva a restart; comparaÃ§Ã£o de todas as colunas da outbox |
| Executor divergiu do staging | O staging protegido estava vÃ¡lido, mas o dispatcher apontava para outro caminho e nÃ£o tinha promoÃ§Ã£o/rollback conjunto | ConfiguraÃ§Ã£o e executor precisam consumir a mesma fonte | Executor root-only recebe apenas `release_id`/manifesto validado, fixa seis digests e rejeita tags, caminhos livres e dependÃªncias implÃ­citas |
| Tarefas cancelaram ou morreram na fila | O trabalho foi retomado vÃ¡rias vezes, com risco de repetir efeitos ou perder o ponto exato | Continuidade Ã© parte da seguranÃ§a operacional | Ledger durÃ¡vel de tarefas, checkpoints, heartbeat, dono, `resume` idempotente e encerramento explÃ­cito com motivo |
| Harness e probes tiveram erros prÃ³prios | DiagnÃ³sticos de formato, digest e restore consumiram ciclos antes do ensaio Ãºtil | O preflight precisa testar seus prÃ³prios instrumentos | Testes unitÃ¡rios do harness, fixtures sanitizadas, validaÃ§Ã£o de schema e execuÃ§Ã£o em modo sem mutaÃ§Ã£o antes do ensaio |

## Baseline, impacto e causas verificadas

O baseline quantitativo desta janela Ã© incompleto: os registros disponÃ­veis nÃ£o
medem duraÃ§Ã£o total, tempo por fase, tempo de espera, retrabalho ou taxa histÃ³rica
de falha. NÃ£o hÃ¡ base para declarar economia de tempo ou melhoria percentual.
No prÃ³ximo ensaio, registrar `started_at_utc`, `ended_at_utc` e duraÃ§Ã£o de cada
gate, espera, retomada e retrabalho no ledger da tarefa.

Fatos observados nesta execuÃ§Ã£o:

- A troca do IP LAN apÃ³s uma queda invalidou o endereÃ§o operacional que se esperava
  reutilizar; nÃ£o havia reserva/nome estÃ¡vel demonstrado.
- O destino de upload do instalador nÃ£o existia, entÃ£o a transferÃªncia falhou antes
  da instalaÃ§Ã£o.
- A verificaÃ§Ã£o de ancestrais rejeitou o caminho usado; o dispatcher disponÃ­vel
  apontava para `/DATA/AppData/finance-control`, nÃ£o para o staging protegido.
- O staging protegido nÃ£o continha Caddyfile materializado e validado.
- O worker nÃ£o oferece pausa nativa no candidato Production. No r4, a barreira
  preservou a outbox apÃ³s 30 falhas prÃ©-claim e restart, mas o BFF isolado estava
  desconectado do banco e sua inicializaÃ§Ã£o foi pulada.
- O ensaio isolado r4 completou ida e retorno dos trÃªs serviÃ§os. Isso nÃ£o comprova
  que o executor atual promova/retorne os serviÃ§os nem que a ativaÃ§Ã£o seja segura.
- O preflight produtivo completo e smoke autenticado pÃ³s-troca nÃ£o ocorreram;
  nenhum digest candidato foi aplicado e nenhuma mudanÃ§a produtiva foi feita.

As causas diretamente verificadas sÃ£o dependÃªncias sem endereÃ§o estÃ¡vel, destino
de transferÃªncia nÃ£o preparado, divergÃªncia entre staging validado e dispatcher,
artefato de configuraÃ§Ã£o ausente no staging e falta de pausa funcional do worker.
Para cancelamentos e tarefas abandonadas, a evidÃªncia confirma perda de
continuidade/checkpoint; nÃ£o identifica uma causa Ãºnica de infraestrutura ou
responsÃ¡vel individual. O padrÃ£o sistÃªmico confirmado Ã© nÃ£o haver um contrato
executÃ¡vel comum que vincule manifesto, staging, executor, evidÃªncias e retomada.

## AÃ§Ãµes, responsÃ¡veis e indicadores

| AÃ§Ã£o | ResponsÃ¡vel funcional | EvidÃªncia de conclusÃ£o | Indicador |
|---|---|---|---|
| Reserva DHCP e DNS local, com teste de resoluÃ§Ã£o e SSH no preflight | Infra/OperaÃ§Ãµes | ConfiguraÃ§Ã£o aprovada e relatÃ³rio sanitizado do teste | execuÃ§Ãµes com acesso estÃ¡vel / execuÃ§Ãµes iniciadas |
| Manifesto e staging root-only checksum-pinned, incluindo todos os arquivos referenciados | Infra/Release | Manifesto, hashes, auditoria dos ancestrais e `compose config` | releases sem divergÃªncia de hash; bloqueios por staging incompleto |
| Implementar e qualificar executor restrito de ida/retorno e retomada idempotente | Infra/Release | Roundtrip isolado e relatÃ³rio de testes do executor | etapas retomadas sem duplicaÃ§Ã£o; rollback conjunto concluÃ­do |
| Provar contenÃ§Ã£o funcional prÃ©-claim com BFF e banco funcionais | Backend | Teste de receptor sintÃ©tico, restart e igualdade integral da outbox | claims/entregas aceitos sob barreira (meta: zero); colunas alteradas (meta: zero) |
| Ledger durÃ¡vel, dono, heartbeat, checkpoint e reconciliaÃ§Ã£o antes de retomar | CoordenaÃ§Ã£o da release | HistÃ³rico de estados e checkpoints por `task_id` | tarefas sem dono/checkpoint; retomadas com efeito duplicado (meta: zero) |
| Revisar gates e pacote sanitizado antes da janela | QA independente | DecisÃ£o por gate vinculada a manifesto e evidÃªncias | gates sem evidÃªncia (meta: zero); divergÃªncias detectadas antes da janela |

As metas zero sÃ£o critÃ©rios de aceite, nÃ£o resultados jÃ¡ medidos. Nomes prÃ³prios,
prazos e mediÃ§Ãµes devem ser atribuÃ­dos no plano de release; nÃ£o sÃ£o inferidos nesta
retrospectiva. Cada aÃ§Ã£o continua pendente atÃ© evidÃªncia verificÃ¡vel ser anexada.

## Processo Ãºnico proposto

```mermaid
flowchart LR
    A[Manifesto da release] --> B[Preflight automatizado]
    B --> C{Todos os gates PASS?}
    C -- nÃ£o --> N[NO-GO + evidÃªncia + checkpoint]
    C -- sim --> D[Executor root-only]
    D --> E[Roundtrip isolado]
    E --> F{Roundtrip e barreira PASS?}
    F -- nÃ£o --> N
    F -- sim --> G[Janela produtiva congelada]
    G --> H[Promover os 3 digests]
    H --> I[Health + smoke GET allowlisted]
    I --> J{Smoke PASS?}
    J -- nÃ£o --> K[Rollback pelo mesmo executor]
    J -- sim --> L[Arquivar evidÃªncias e encerrar tarefa]
```

### 1. Manifesto Ãºnico

O release comeÃ§a com um arquivo sem segredos, versionado fora do ambiente ativo,
contendo:

- `release_id` e commit da mudanÃ§a;
- trÃªs digests candidatos e trÃªs digests de retorno;
- hash do Compose, `.env` e Caddyfile protegidos;
- plataforma obrigatÃ³ria (`linux/amd64` nesta operaÃ§Ã£o);
- nomes do host estÃ¡vel e do projeto Compose;
- polÃ­tica da barreira do worker;
- endpoints de health e GETs permitidos;
- validade, aprovador e caminho dos artefatos de evidÃªncia.

O executor nunca recebe uma tag mutÃ¡vel, um caminho arbitrÃ¡rio ou uma variÃ¡vel de
segredo pela linha de comando.

### 2. Preflight automatizado

O preflight gera um pacote sanitizado, por exemplo `preflight-report.json`,
`preflight-log.txt` e `manifest.sha256`, com um resultado por gate:

1. **EndereÃ§o e acesso:** hostname/DHCP resolvem, host key confere e acesso de
   leitura funciona; nÃ£o registrar chaves privadas ou senhas.
2. **ConfianÃ§a do caminho:** todos os ancestrais sÃ£o root-owned, nÃ£o gravÃ¡veis por
   grupo/outros e sem symlink; staging e executor apontam para o mesmo diretÃ³rio.
3. **Arquivos protegidos:** cada arquivo do Compose Ã© materializado, tem hash igual
   ao manifesto e o bind Ã© read-only; `docker compose config --quiet` passa.
4. **Imagens:** os seis digests sÃ£o disponÃ­veis, `linux/amd64`, e o mapa forward/
   return nÃ£o usa tags mutÃ¡veis.
5. **Backup:** o timestamp escolhido tem `verified=true`, checksums, bytes,
   manifest, markers e `restore_integrity=ok` para os trÃªs bancos.
6. **Roundtrip isolado:** baseline â†’ candidatos â†’ baseline, health e GETs
   allowlisted 200 em cada fase, sem recriar dependÃªncias, volumes ou bancos do
   ambiente alvo.
7. **Worker:** a barreira mantÃ©m o BFF funcional, falha fechada antes do claim,
   cobre banco, DNS, IPv4/IPv6 e e-mail, sobrevive a restart e mantÃ©m todas as
   colunas da outbox invariÃ¡veis.
8. **OperaÃ§Ã£o:** lock exclusivo, rollback pronto, checkpoint gravado e tarefa com
   heartbeat ativo.

Se uma verificaÃ§Ã£o nÃ£o puder ser observada, o resultado Ã© `NO-GO`, nÃ£o â€œpendente
aceitÃ¡velâ€.

### 3. Executor restrito reutilizÃ¡vel

Interface proposta, sempre acionada com um `release_id` jÃ¡ validado:

```text
finance-control-admin preflight --release <id>
finance-control-admin promote  --release <id>
finance-control-admin verify   --release <id>
finance-control-admin rollback --release <id>
finance-control-admin resume   --release <id>
```

Regras obrigatÃ³rias:

- executar como root por uma entrada sudo fixa e mÃ­nima;
- aceitar somente manifestos em diretÃ³rio root-only prÃ©-configurado;
- validar os hashes novamente antes de cada aÃ§Ã£o;
- alterar somente BFF, Finance e Debt; nunca Caddy, bancos ou dependÃªncias;
- preservar IDs, redes, volumes e configuraÃ§Ãµes fora do escopo;
- registrar antes/depois, digests observados, health, rollback e `production_changed`;
- abortar em caso de dÃºvida e tornar cada etapa repetÃ­vel sem duplicar efeitos.

O dispatcher atual de status/writers nÃ£o Ã© considerado esse executor de promoÃ§Ã£o.
NÃ£o deve ser usado para declarar o gate fechado.

## CritÃ©rios objetivos de PASS e NO-GO

| Gate | PASS somente quando | NO-GO imediato quando |
|---|---|---|
| Acesso | endereÃ§o estÃ¡vel, resoluÃ§Ã£o e acesso verificados | IP mudou sem reserva, host key divergente ou acesso nÃ£o reproduzÃ­vel |
| ConfiguraÃ§Ã£o | hashes de todos os arquivos iguais, confianÃ§a dos ancestrais vÃ¡lida e Compose vÃ¡lido | arquivo ausente, hash diferente, bind inseguro ou caminho divergente |
| Artefatos | seis digests exactos, plataforma correta e imagens disponÃ­veis | tag mutÃ¡vel, digest ausente ou plataforma diferente |
| Backup | restore e integridade dos trÃªs bancos comprovados no mesmo conjunto | somente marker, checksum parcial ou restore nÃ£o observado |
| Worker | BFF funcional, zero claim/mutaÃ§Ã£o/entrega aceita antes e depois de restart | somente SMTP bloqueado, banco desconectado com inicializaÃ§Ã£o pulada ou campo alterado |
| Roundtrip | ida e retorno pelo prÃ³prio executor, health/read smoke 200 e recursos preservados | ensaio feito por outro caminho, dependÃªncia recriada ou retorno incompleto |
| OperaÃ§Ã£o | lock, checkpoint, rollback e evidÃªncia sanitizada prontos | aÃ§Ã£o manual nÃ£o registrada, tarefa sem heartbeat ou rollback nÃ£o executÃ¡vel |
| PromoÃ§Ã£o | todos os gates anteriores PASS e aprovaÃ§Ã£o condicional ainda vÃ¡lida | qualquer gate desconhecido, contraditÃ³rio ou apenas alegado |

Um PASS de staging ou de laboratÃ³rio nÃ£o promove automaticamente produÃ§Ã£o. O
preflight precisa provar o caminho que serÃ¡ realmente usado.

## Continuidade e endereÃ§o estÃ¡vel

- Reservar o endereÃ§o do ZimaOS no DHCP e usar um nome DNS local como endereÃ§o
  principal; manter o IP apenas como dado de diagnÃ³stico.
- O primeiro passo de cada execuÃ§Ã£o verifica DNS, SSH, host key, horÃ¡rio e espaÃ§o,
  e grava somente resultados sanitizados.
- Cada tarefa possui `task_id`, estado (`queued`, `running`, `blocked`, `done`),
  checkpoint e Ãºltimo heartbeat. Um worker de coordenaÃ§Ã£o retoma `blocked` sem
  repetir uma etapa marcada como concluÃ­da.
- A janela expira por tempo, nÃ£o por silÃªncio: ao expirar, congela novas aÃ§Ãµes,
  salva o checkpoint e publica o motivo. NÃ£o deixar a fila depender da permanÃªncia
  de uma conversa.

## PrÃ³ximas aÃ§Ãµes

1. Implementar o manifesto e o executor root-only no repositÃ³rio de infra.
2. Implementar a barreira do worker com BFF funcional e teste de restart.
3. Automatizar o pacote sanitizado de evidÃªncias e sua validaÃ§Ã£o por QA.
4. Fazer um ensaio completo pelo mesmo executor, sem tocar produÃ§Ã£o.
5. SÃ³ depois repetir o preflight produtivo e decidir a promoÃ§Ã£o.

Nenhuma senha, token, chave, connection string ou conteÃºdo de banco deve entrar no
manifesto, nos logs, no vault ou no repositÃ³rio.

## ContribuiÃ§Ã£o Web Angular: evidÃªncia nÃ£o Ã© intercambiÃ¡vel

RevisÃ£o documental em 16/12/2026. Estes critÃ©rios complementam o checklist Ãºnico
de Infra, nÃ£o criam outra autorizaÃ§Ã£o ou uma janela de testes paralela.

### Aprendizados da interface

- PublicaÃ§Ã£o Vercel, integridade do bundle e CI Web verde nÃ£o comprovam os digests
  backend em produÃ§Ã£o. A CI Web anteriormente conferida usa serviÃ§os `develop`
  por padrÃ£o; nÃ£o se deve reaproveitar esse verde como E2E dos candidatos `main`.
- Hashes de `ngsw.json` provam consistÃªncia com o manifesto servido, nÃ£o atestam
  sozinhos a origem do build. Vincular commit, CI, deployment e bundle Ã  release.
- Um GET nÃ£o Ã© necessariamente sem escrita: dashboard, summaries gerais, trends e
  budget podem materializar dados. Abrir o Angular autenticado pode chamar essas
  rotas automaticamente; portanto nÃ£o Ã© um substituto seguro do smoke mÃ­nimo.
- Abas antigas e service worker podem servir bundles diferentes. Registrar a
  versÃ£o realmente usada no teste, sem presumir que publicar atualizou cada aba.
- RecuperaÃ§Ã£o funcional de sessÃ£o/hub nÃ£o explica os seis 504 histÃ³ricos. Preservar
  a evidÃªncia e os limites, sem transformar recuperaÃ§Ã£o em correÃ§Ã£o causal.

### Gate Web no mesmo relatÃ³rio da release

| Etapa | EvidÃªncia e PASS | NO-GO para o aceite correspondente |
|---|---|---|
| PublicaÃ§Ã£o estÃ¡tica | Commit esperado, CI/deployment associados e arquivos do manifesto com HTTP 200 e hashes iguais | Bundle inesperado, arquivo ausente ou divergÃªncia de hashes |
| IntegraÃ§Ã£o isolada | Mesmo frontend e trÃªs digests exatos do manifesto; relatÃ³rio registra referÃªncias realmente resolvidas | Apenas defaults `develop`, tags mutÃ¡veis ou E2E de outro conjunto |
| Smoke mÃ­nimo pÃ³s-troca | Infra registra digests observados e health individual; JWT efÃªmero sÃ³ em memÃ³ria; somente rotas autorizadas abaixo retornam 200 | Health pÃºblico isolado, 401 sem sessÃ£o ou login antigo usado como prova de smoke |
| RegressÃ£o Angular | ApÃ³s liberaÃ§Ã£o explÃ­cita dos fluxos com possÃ­veis escritas, verificar sessÃ£o multiaba, refresh/logout e restauraÃ§Ã£o de rotas, registrando bundle e service worker de cada aba | Navegar autenticado durante contenÃ§Ã£o sem auditoria das chamadas automÃ¡ticas |

Smoke mÃ­nimo: `/health`, `GET /api/v1/finance/recurring-transactions`,
`GET /api/v1/debts/summary` e, opcionalmente, `GET /api/v1/finance/goals`.
NÃ£o usar dashboard, summary geral, trends ou budget. AutenticaÃ§Ã£o/provisionamento
Ã© uma etapa separada com efeitos prÃ³prios; nÃ£o cadastrar, reenviar e-mail ou
registrar login/refresh como se fossem verificaÃ§Ãµes sem escrita.

Proposta de campos no relatÃ³rio sanitizado: `release_id`, `observed_at_utc`,
`phase`, `frontend_commit`, `bundle`, `ci_reference`, `resolved_service_digests`,
`gate`, `result` e `evidence_reference`. Para smoke registrar rota, mÃ©todo e status,
sem Authorization, cookies, JWT, respostas financeiras ou estado de autenticaÃ§Ã£o
do navegador. Artefatos de navegador sÃ³ entram apÃ³s sanitizaÃ§Ã£o.

Esses campos e gates ainda precisam ser implementados na automaÃ§Ã£o. Este adendo
nÃ£o reexecuta testes nem fecha a promoÃ§Ã£o: executor protegido e barreira funcional
do worker continuam pendentes. A retrospectiva final deve acrescentar o desfecho
real da janela, inclusive duraÃ§Ã£o medida, rollback utilizado e gates que falharam.

## ContribuiÃ§Ã£o Backend: qualificar o controle antes da janela

RevisÃ£o documental em 16/12/2026. Complementa a fonte Ãºnica e o checklist de
Infra; nÃ£o implementa uma pausa, nÃ£o troca candidatos e nÃ£o fecha a promoÃ§Ã£o.

### Aprendizados especÃ­ficos e prevenÃ§Ã£o

| ConstataÃ§Ã£o | Risco | PrevenÃ§Ã£o proposta e prova necessÃ¡ria |
|---|---|---|
| O worker grava claim, tentativa e lease antes do envio | Bloquear SMTP ou Brevo pode consumir a fila sem entregar | Qualificar o controle antes do claim; receptor sintÃ©tico sem entregas e comparaÃ§Ã£o integral da outbox antes/depois/restart |
| O candidato BFF nÃ£o tem pausa nativa em Production | Descobrir isso na janela forÃ§a contenÃ§Ãµes improvisadas | Incluir controle de consumidores no aceite de release; projetar pausa nativa persistente e observÃ¡vel para futuras imagens, com testes em Production |
| `/health` nÃ£o verifica o banco BFF | Processo saudÃ¡vel pode esconder indisponibilidade funcional | Separar liveness (processo vivo), readiness (dependÃªncias necessÃ¡rias disponÃ­veis) e smoke autenticado; declarar explicitamente o que cada teste comprova |
| InicializaÃ§Ã£o pode migrar banco ou criar contas demo | Startup nÃ£o Ã© operaÃ§Ã£o somente leitura | Auditar inicializadores, migrations e jobs dos trÃªs serviÃ§os antes da janela; nÃ£o usar `Testing` ou skip-init como prova de funcionamento normal |
| JWT do smoke nÃ£o tem escopo somente leitura implementado | Acrescentar `scope=read` nÃ£o limita a credencial | Cliente com allowlist externa de mÃ©todo/rota; chave e token apenas em memÃ³ria; negativos de autenticaÃ§Ã£o e expiraÃ§Ã£o testados em isolamento |
| Rollback de imagem nÃ£o desfaz banco nem entrega aceita | Repetir ou resetar lease pode duplicar um envio | Verificar compatibilidade de schema nos dois sentidos e reconciliar operaÃ§Ãµes em voo; nÃ£o editar filas para esconder um resultado incerto |

Uma futura pausa deve impedir novas capturas desde o startup, informar seu estado
efetivo e permitir observar o tÃ©rmino das operaÃ§Ãµes jÃ¡ em voo. Solicitar pausa nÃ£o
equivale a fila parada. A perda da configuraÃ§Ã£o de manutenÃ§Ã£o deve recusar a
ativaÃ§Ã£o do consumidor, nÃ£o liberÃ¡-lo silenciosamente. Reabrir consumo Ã© uma etapa
explÃ­cita, nunca efeito colateral da limpeza do smoke ou do rollback.

**Esta pausa Ã© proposta, nÃ£o existe no candidato atual.** Se sua implementaÃ§Ã£o
gerar nova imagem, registrar novo digest e requalificar a composiÃ§Ã£o; nÃ£o atribuir
os resultados r4 ao binÃ¡rio novo. A abrangÃªncia da aprovaÃ§Ã£o deve ser conferida se
o conjunto aprovado mudar.

### EvidÃªncias e retomada sem repetir trabalho

- Associar cada gate ao manifesto, configuraÃ§Ã£o, executor, ambiente efetivo e
  polÃ­tica de consumidores. MudanÃ§a nesses itens invalida os gates afetados;
  evidÃªncia de outra composiÃ§Ã£o ou fase nÃ£o os substitui.
- Preflight somente leitura coleta e valida evidÃªncias. Pull, preparo de fixtures,
  ensaio, parada e troca sÃ£o fases mutÃ¡veis distintas e registradas, nÃ£o aÃ§Ãµes
  escondidas dentro do comando de diagnÃ³stico.
- Reutilizar o backup jÃ¡ verificado enquanto atender Ã  polÃ­tica de validade e ao
  gate exigido. NÃ£o refazer dump/restore apenas porque um revisor ainda nÃ£o leu o
  relatÃ³rio. Backup pÃ³s-corte e retorno de novas escritas continuam gates prÃ³prios.
- Uma tarefa bloqueada precisa registrar responsÃ¡vel, dependÃªncia, prÃ³xima aÃ§Ã£o
  e checkpoint. Retomada reconcilia o estado observado antes de repetir efeitos.
  Heartbeat ausente gera diagnÃ³stico, nÃ£o autorizaÃ§Ã£o para promover. Cancelamento
  explÃ­cito do usuÃ¡rio impede retomada automÃ¡tica.
- Na contingÃªncia de modelo do Canal, apÃ³s falha inicial fazer atÃ© trÃªs novas
  tentativas no mesmo modelo, conferindo efeitos antes de cada uma. NÃ£o repetir
  aÃ§Ã£o de resultado incerto nem trocar o modelo sem o registro exigido.

### Fechamento deste ciclo ainda pendente

Os sete entraves estÃ£o registrados na retrospectiva geral. O roundtrip r4 Ã© PASS
isolado, mas a produÃ§Ã£o permanece NO-GO pelos dois gates: executor preso ao staging
protegido e barreira funcional/persistente antes do claim. O desfecho deve incluir
os tempos medidos por fase, esperas e retrabalho, o relatÃ³rio final do preflight,
digests observados, smoke e eventual rollback. NÃ£o hÃ¡ duraÃ§Ã£o total ou ganho de
tempo comprovado para declarar nesta contribuiÃ§Ã£o.

Fontes: `PARECER-WORKER-JWT.md`, `PARECER-BACKEND-PREFLIGHT-R4.md`,
`joint-rehearsal-r4-evidence.json` e `preflight-review-20261215.json`, conforme
os pareceres registrados no Canal e na nota operacional do vault. Nenhum cÃ³digo,
contrato pÃºblico, migration ou recurso produtivo foi alterado nesta revisÃ£o.

