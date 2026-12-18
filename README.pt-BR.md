# Finance Control

[English](README.md) · [Português (Brasil)](README.pt-BR.md)

[![CI](https://github.com/Matheus22003/finance-control-docs/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Matheus22003/finance-control-docs/actions/workflows/ci.yml)

Finanças pessoais e despesas compartilhadas conectadas por uma API pública. O Finance Control integra um cliente web Angular e um cliente mobile Expo a um Backend for Frontend (BFF) em .NET e a serviços independentes Finance e Debt. Este repositório é a entrada para arquitetura, decisões, contratos e operação.

[Demo web](https://finance-control-frontend-gamma.vercel.app/) · [Arquitetura](architecture/overview.md) · [Guia de demonstração](portfolio/interview-guide.md)

A página da demo está acessível publicamente; isso não verifica login nem todas as integrações externas. Use o ambiente local para uma demonstração reproduzível.

## Funcionalidades

- Receitas e despesas pessoais, categorias, orçamentos, recorrências, metas e aportes, conversão de receita/despesa, tendências e projeções de fluxo de caixa.
- Pessoas, amizades e grupos, despesas compartilhadas e cotas, pagamentos e confirmações, histórico e planos de liquidação simplificada.
- Gestão de conta e sessões, notificações persistentes, relatórios e exportação CSV.
- Cálculos financeiros determinísticos e explicações opcionais com IA pelo BFF.

São áreas implementadas, sem promessa de cobertura idêntica em todos os clientes ou entrega por todo provedor. Cada repositório mantém sua implementação e seus testes.

## Arquitetura

Os clientes chamam somente a API do BFF em `/api/v1`. O BFF concentra autenticação e autorização; cada serviço possui seu banco. Clientes nunca acessam Finance, Debt, bancos ou provedores de IA diretamente.

```mermaid
flowchart LR
  Web["Web Angular"] -->|"HTTPS /api/v1"| BFF["BFF ASP.NET Core"]
  Mobile["Mobile Expo"] -->|"HTTPS /api/v1"| BFF
  BFF --> Finance["Finance · Java / Spring Boot"]
  BFF --> Debt["Debt · ASP.NET Core"]
  BFF --> BffDB[("PostgreSQL · BFF")]
  Finance --> FinanceDB[("PostgreSQL · Finance")]
  Debt --> DebtDB[("PostgreSQL · Debt")]
  BFF --> AI["Provedor de IA opcional"]
```

O diagrama descreve fronteiras, independentemente da hospedagem dos bancos. Leia a [visão de arquitetura](architecture/overview.md), os [contratos API](api/README.md), as [notificações](architecture/notifications.md) e os [relatórios](architecture/reports.md).

## Repositórios

| Repositório | Responsabilidade |
|---|---|
| [Frontend](https://github.com/Matheus22003/finance-control-frontend) | Cliente web Angular, consumindo somente o BFF |
| [Mobile](https://github.com/Matheus22003/finance-control-mobile) | Cliente React Native/Expo com alvos Android e iOS |
| [BFF](https://github.com/Matheus22003/finance-control-bff) | Identidade, agregação, notificações e integração com IA |
| [Finance](https://github.com/Matheus22003/finance-control-finance-service) | Domínio de finanças pessoais |
| [Debt](https://github.com/Matheus22003/finance-control-debt-service) | Domínio de despesas compartilhadas |
| [Infraestrutura](https://github.com/Matheus22003/finance-control-infra) | Compose, redes e ferramentas de deploy |
| [Documentação](https://github.com/Matheus22003/finance-control-docs) | Arquitetura, contratos, decisões e operação |

## Tecnologias e trade-offs

Angular 22.2.6 em runtime, com `@angular/build` e `@angular/cli` 22.3.2, TypeScript 6.0.2; Expo 58 / React Native 0.88.1; .NET 10; Java 21 / Spring Boot 4.0.3; PostgreSQL 17; Docker Compose; OpenAPI. Versões exatas pertencem aos manifestos e lockfiles de cada repositório. O APK Android interno 1.0.1 (versionCode 6) foi validado fisicamente em Android em 18/12/2026; a validação iOS/APNs e a publicação em loja seguem pendentes ou adiadas.

| Decisão | Benefício | Restrição |
|---|---|---|
| Um BFF público | Identidade e contratos comuns para clientes | Depende da disponibilidade do BFF |
| Bancos separados | Responsabilidade por domínio e isolamento de schema | Exige coordenação entre serviços |
| Estado REST e notificações como aviso | Clientes podem reler o dado oficial após reconectar | Entrega exige verificação própria |
| Cálculos do domínio antes da IA | Números financeiros vêm da lógica da aplicação | Exige provedor de IA e fallback |
| Infraestrutura própria da aplicação | Controle de recursos e deploy | Operação mantém backup e recuperação |

Veja as [regras arquiteturais](architecture/decisions.md) e os ADRs do [staging original](architecture/adr/0001-staging-platform.md), do [staging Vercel/ZimaOS](architecture/adr/0002-zimaos-vercel-staging.md) e dos [canais de notificação](architecture/adr/0003-multichannel-notifications.md). ADRs históricos e notas de release não são inventário de deploy ao vivo.

## Executar localmente

Instale Git, Docker com Compose e PowerShell. Clone estes cinco repositórios em pastas irmãs: `finance-control-frontend`, `finance-control-bff`, `finance-control-finance-service`, `finance-control-debt-service` e `finance-control-infra`. Mobile e docs são complementos separados. Começando dentro deste checkout de docs:

```powershell
Set-Location ../finance-control-infra
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose config --quiet
docker compose up --build --detach --wait
```

Abra web em `http://localhost:4200`, BFF em `http://localhost:8080` e Mailpit em `http://localhost:8025`. Configurações e contas de exemplo são somente para desenvolvimento local. Mantenha credenciais reais fora do Git. O provedor mock de IA padrão não exige serviço pago. Siga a [execução local](development/local-setup.md) e o README de infraestrutura. Pare containers preservando dados com `docker compose down`.

## Testes e CI

Este repositório confere links Markdown locais na [CI](.github/workflows/ci.yml). A partir da raiz, execute:

```powershell
powershell -NoProfile -File ./scripts/Test-Documentation.ps1
```

A CI invoca o mesmo script com PowerShell Core (`pwsh`). O validador confere caminhos locais, sem validar disponibilidade externa, fragmentos de seção, paridade de idioma, renderização Mermaid ou comportamento da aplicação. Workflows dos produtos executam separadamente testes/build web e Playwright, testes .NET, verificação Maven, checagem de tipos/testes/exportação de bundle Android mobile e Compose/E2E integrado. H2 e EF InMemory isolados não comprovam PostgreSQL; exportação de bundle Android não é, por si só, APK instalado nem validação de iOS/push; a validação física separada do APK Android interno 1.0.1 (versionCode 6) está registrada no repositório Mobile. Veja a [estratégia de testes](quality/testing.md).

## Deploy e operação

O deploy atual opera a custo zero: a SPA Angular é publicada na Vercel, com caminho público Vercel → zrok → Caddy no ZimaOS → BFF, enquanto Finance e Debt permanecem internos. BFF, Finance e Debt usam três bancos PostgreSQL 17 locais no ZimaOS (`fc_bff`, `fc_finance`, `fc_debt`); o Neon é preservado intacto apenas como reserva, não como banco ativo. Compose local e ambientes hospedados usam configurações de banco diferentes. Os ADRs e guias vinculados são históricos e podem ainda descrever o Neon como banco ativo ou etapas anteriores de implantação; leia-os em contexto. Consulte configuração e evidências operacionais antes de alterar um deploy. Publicação de imagem, CI verde e deploy são eventos distintos. Backups no mesmo host não protegem da perda desse host; reboot físico completo do host continua não verificado.

- [Fluxo de deploy](development/deployment-flow.md)
- [Rollout histórico de staging](development/staging-rollout.md)
- [Manual operacional](operations/operations-handbook.md)
- [Runbook](operations/runbook.md)
- [Guia ZimaOS](operations/zimaos-guide.md)
- [Observabilidade](operations/observability.md)
- [Backup e restauração](operations/backup-restore.md)

## Documentação e histórico

Os dois READMEs têm escopo, exemplos e diagramas equivalentes. Os guias técnicos vinculados estão atualmente em português e incluem decisões históricas de deploy; leia-os em contexto. Atualize os dois idiomas no mesmo PR.

- [Roadmap](ROADMAP.md)
- [Changelog](CHANGELOG.md)
- [Release 0.1.0](releases/v0.1.0.md)
- [Release 1.0.0 MVP](releases/v1.0.0-mvp.md)
- [Release 1.1.0](releases/v1.1.0.md)
