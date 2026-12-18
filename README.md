# Finance Control

[English](README.md) · [Português (Brasil)](README.pt-BR.md)

[![CI](https://github.com/Matheus22003/finance-control-docs/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Matheus22003/finance-control-docs/actions/workflows/ci.yml)

Personal finance and shared expenses connected through one public API. Finance Control combines an Angular web client and an Expo mobile client with a .NET Backend for Frontend (BFF) and independent Finance and Debt services. This repository is the entry point to its architecture, decisions, contracts and operations.

[Web demo](https://finance-control-frontend-gamma.vercel.app/) · [Architecture](architecture/overview.md) · [Demo guide](portfolio/interview-guide.md)

The demo page is reachable publicly; this does not verify sign-in or every external integration. Use the local environment for a reproducible walkthrough.

## Capabilities

- Personal income and expenses, categories, budgets, recurring transactions, goals and contributions, income/expense conversion, trends and cash-flow projections.
- People, friendships and groups, shared expenses and shares, payments and confirmations, change history and simplified settlement plans.
- Account and session management, persistent notifications, reports and CSV export.
- Deterministic financial calculations and optional AI-assisted explanations through the BFF.

These are implementation areas, not a claim of identical coverage on every client or successful delivery through every provider. Each repository owns its implementation and tests.

## Architecture

Clients call only the BFF API at `/api/v1`. The BFF owns authentication and authorization; each service owns its database. Clients never connect directly to Finance, Debt, databases or AI providers.

```mermaid
flowchart LR
  Web["Angular web"] -->|"HTTPS /api/v1"| BFF["ASP.NET Core BFF"]
  Mobile["Expo mobile"] -->|"HTTPS /api/v1"| BFF
  BFF --> Finance["Finance · Java / Spring Boot"]
  BFF --> Debt["Debt · ASP.NET Core"]
  BFF --> BffDB[("PostgreSQL · BFF")]
  Finance --> FinanceDB[("PostgreSQL · Finance")]
  Debt --> DebtDB[("PostgreSQL · Debt")]
  BFF --> AI["Optional AI provider"]
```

The diagram describes boundaries, independently of database hosting. Read the [architecture overview](architecture/overview.md), [API contracts](api/README.md), [notifications](architecture/notifications.md) and [reports](architecture/reports.md).

## Repositories

| Repository | Responsibility |
|---|---|
| [Frontend](https://github.com/Matheus22003/finance-control-frontend) | Angular web client, consuming only the BFF |
| [Mobile](https://github.com/Matheus22003/finance-control-mobile) | React Native/Expo client with Android and iOS targets |
| [BFF](https://github.com/Matheus22003/finance-control-bff) | Identity, aggregation, notifications and AI integration |
| [Finance](https://github.com/Matheus22003/finance-control-finance-service) | Personal finance domain |
| [Debt](https://github.com/Matheus22003/finance-control-debt-service) | Shared-expense domain |
| [Infrastructure](https://github.com/Matheus22003/finance-control-infra) | Compose, networks and deployment tooling |
| [Documentation](https://github.com/Matheus22003/finance-control-docs) | Architecture, contracts, decisions and operations |

## Stack and trade-offs

Angular 22.2.6 runtime with `@angular/build` and `@angular/cli` 22.3.2, TypeScript 6.0.2; Expo 58 / React Native 0.88.1; .NET 10; Java 21 / Spring Boot 4.0.3; PostgreSQL 17; Docker Compose; OpenAPI. Exact dependency versions belong to each repository manifest and lockfile. The internal Android APK 1.0.1 (versionCode 6) was physically validated on Android on 18/12/2026; iOS/APNs validation and store publication remain pending or deferred.

| Decision | Benefit | Constraint |
|---|---|---|
| One public BFF | Shared identity and client-facing contracts | Depends on BFF availability |
| Separate databases | Domain ownership and schema isolation | Cross-service sync needed |
| REST state and notification hints | Clients can reread authoritative data after reconnecting | Delivery checked separately |
| Domain calculations before AI | Financial numbers come from application logic | Needs AI provider and fallback |
| Self-hosted application infrastructure | Control over resources and deployment | Ops owns backup and recovery |

See [architectural rules](architecture/decisions.md) and the ADRs for [original staging](architecture/adr/0001-staging-platform.md), [Vercel/ZimaOS staging](architecture/adr/0002-zimaos-vercel-staging.md) and [notification channels](architecture/adr/0003-multichannel-notifications.md). Historical ADRs and release notes are not a live deployment inventory.

## Run locally

Install Git, Docker with Compose and PowerShell. Clone these five repositories into sibling folders: `finance-control-frontend`, `finance-control-bff`, `finance-control-finance-service`, `finance-control-debt-service` and `finance-control-infra`. Mobile and docs are separate companions. Starting inside this docs checkout:

```powershell
Set-Location ../finance-control-infra
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose config --quiet
docker compose up --build --detach --wait
```

Open web at `http://localhost:4200`, BFF at `http://localhost:8080` and Mailpit at `http://localhost:8025`. Example settings and seeded accounts are for local development only. Keep real credentials out of Git. The default mock AI provider needs no paid service. Follow [local setup](development/local-setup.md) and the infrastructure README. Stop containers while retaining data with `docker compose down`.

## Tests and CI

This repository checks local Markdown links in [CI](.github/workflows/ci.yml). From its root, run:

```powershell
powershell -NoProfile -File ./scripts/Test-Documentation.ps1
```

CI invokes the same script with PowerShell Core (`pwsh`). The validator checks local paths, not external availability, heading fragments, language parity, Mermaid rendering or application behavior. Application workflows separately run web tests/build and Playwright, .NET tests, Maven verification, mobile type checking/tests/Android bundle export, and integrated Compose/E2E. H2 and EF InMemory alone do not prove PostgreSQL behavior; an Android bundle export is not by itself an installed APK or an iOS/push validation; the separate physical validation of internal Android APK 1.0.1 (versionCode 6) is recorded in the Mobile repository. See [testing strategy](quality/testing.md).

## Deployment and operations

The current deployment runs at zero cost: the Angular SPA is published on Vercel, with the public path Vercel → zrok → Caddy on ZimaOS → BFF, while Finance and Debt remain internal. BFF, Finance and Debt use three local PostgreSQL 17 databases on ZimaOS (`fc_bff`, `fc_finance`, `fc_debt`); Neon is preserved intact only as a reserve, not as the active database. Local Compose and hosted environments use different database configuration. The linked ADRs and guides are historical and may still describe Neon as the active database or earlier rollout stages; read them in context. Consult configuration and operational evidence before changing a deployment. Image publication, green CI and deployment are distinct events. Same-host backups do not protect against losing that host; a full physical reboot of the host remains unverified.

- [Deployment flow](development/deployment-flow.md)
- [Historical staging rollout](development/staging-rollout.md)
- [Operations handbook](operations/operations-handbook.md)
- [Runbook](operations/runbook.md)
- [ZimaOS guide](operations/zimaos-guide.md)
- [Observability](operations/observability.md)
- [Backup and restore](operations/backup-restore.md)

## Documentation and history

Both READMEs share scope, examples and diagrams. Linked technical guides are currently in Portuguese and include historical deployment decisions; read them in context. Update both languages in the same PR.

- [Roadmap](ROADMAP.md)
- [Changelog](CHANGELOG.md)
- [Release 0.1.0](releases/v0.1.0.md)
- [Release 1.0.0 MVP](releases/v1.0.0-mvp.md)
- [Release 1.1.0](releases/v1.1.0.md)
