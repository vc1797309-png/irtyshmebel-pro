# Multi-artifact workspace

Monorepo for several independent web products, including the Sunday school site, Irtysh Development CRM, AutoCraft 55, ОмскСервис Про, and ОмскДоставка 55.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/autocraft55 run dev` — run the AutoCraft 55 frontend
- AutoCraft FastAPI runs through the managed `artifacts/autocraft55: api` workflow on port 24724
- ОмскСервис Про web runs through `artifacts/omsk-service-pro: web`; its FastAPI API runs through `artifacts/omsk-service-pro: api`
- ОмскСервис Про production container is built with `docker build -f artifacts/omsk-service-pro/Dockerfile -t omsk-service-pro .` and serves API + frontend on port 8080
- ОмскДоставка 55 preview runs through `artifacts/omsk-delivery-55: web`; one FastAPI process serves its compiled frontend, API, and `/health` on the artifact port
- ОмскДоставка 55 production container is built with `docker build -f artifacts/omsk-delivery-55/Dockerfile -t omsk-delivery-55 .` and listens on port 8080
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes only after checking the shared schema; it contains service tables not represented in Drizzle, so an unfiltered push can attempt to alter unrelated data. For furniture tables, use the additive SQL migration.
- Shared API environment: `DATABASE_URL` — Postgres connection string
- AutoCraft adds `SESSION_SECRET` and optional S3-compatible photo storage; see `artifacts/autocraft55/README.md`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Shared API: Express 5
- AutoCraft, ОмскСервис Про, and ОмскДоставка 55 APIs: FastAPI with SQLAlchemy and psycopg
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/sad-dobra/` — Sunday school site.
- `artifacts/irtyshdev-crm/` — real-estate CRM.
- `artifacts/irtyshmebel-pro/` — standalone furniture-factory storefront, product catalog, configurator and workshop demo.
- `artifacts/autocraft55/` — separate detailing and auto-service CRM, customer portal, FastAPI backend, Dockerfile and run guide.
- `artifacts/omsk-service-pro/` — separate four-industry service and delivery CRM, public storefronts, FastAPI backend, Dockerfile and Russian deployment guide.
- `artifacts/omsk-delivery-55/` — separate Omsk dispatch and courier CRM, public order calculator, FastAPI backend, Dockerfile and Russian deployment guide.
- `lib/api-spec/openapi.yaml` — shared generated-client contract, including AutoCraft, ОмскСервис Про, ОмскДоставка 55, and ИртышМебель Про routes.
- `.github/workflows/omsk-service-pro.yml` — typecheck, tests, and Docker build only; it does not publish or deploy.
- `.github/workflows/omsk-delivery-55.yml` — typecheck, API tests, and Docker build only; it does not publish or deploy.
- `.github/workflows/autocraft55-container.yml` — optional OCI image build and push; it does not deploy a live service.

## Architecture decisions

- Each product stays in its own artifact; the CRMs do not share UI or product tables with the school site or each other.
- AutoCraft's FastAPI tables use the `ac_` prefix in the workspace PostgreSQL database.
- ОмскСервис Про's FastAPI tables use the `osp_` prefix to keep its records separate from the other products.
- ОмскДоставка 55's FastAPI tables use the `od_` prefix to keep delivery data separate from the other products.
- Uploaded photos use Google Cloud Storage when `GCS_BUCKET` is set, or S3 when all four S3 settings are present; otherwise the app uses local disk, which is temporary in production containers.
- Customer tracking links are unguessable signed bearer tokens; the database stores only their SHA-256 hashes.
- The AutoCraft GitHub workflow may publish a container image when registry secrets exist, but it never deploys the service.

## Product

AutoCraft 55 supports customer booking and order tracking, employee roles, work-order intake, estimates, photos, reminders, service history, and operating analytics.

ОмскСервис Про shares dispatch workflows across cleaning, 19-litre water delivery, window/climate repair, and construction-material/cargo delivery. Its terminology, catalog, and brand colors change with the selected business profile.

ОмскДоставка 55 provides dispatch, courier routes, customer tracking, delivery proof, payments, container balances, and approximate route estimates for Omsk. Its demo seed contains synthetic data only.

ИртышМебель Про is a furniture-factory demo with an Omsk storefront, customer-safe contract tracker, workshop CRM, cutting layout, labor and stock reservations. It uses synthetic demo records; do not store real customer details or publish the CRM for real operations until authentication and access controls are added. When `DATABASE_URL` is absent, the furniture API uses in-memory PGlite and warns that changes will not persist.

## User preferences

- Keep AutoCraft 55 as a separate artifact from the Sunday school and real-estate products.

## Gotchas

- Run API codegen after changing `lib/api-spec/openapi.yaml`.
- Set `AUTOCRAFT_INIT_DB=true` and `AUTOCRAFT_SEED_DEMO=true` for the development API workflow; do not point it at a production database.
- Set all three `YC_S3_*` credential variables together; partial configuration fails explicitly.
- Local AutoCraft uploads are ephemeral. Configure S3 for any multi-instance or production runtime.
- ОмскСервис Про can create production tables and seed demo data at startup with `OSP_AUTO_SEED=true`, but only when `osp_team_members` is empty; otherwise seed manually with `python -m app.seed`.
- ОмскСервис Про uses `S3_ENDPOINT_URL`, `S3_BUCKET`, `S3_ACCESS_KEY`, and `S3_SECRET_KEY`; with none set, protected local-disk uploads are used, but they may be lost on container restart.
- ОмскСервис Про `OSP_DEMO_ENABLED=true` exposes passwordless one-click login for all demo roles; enable it only with synthetic data.
- ОмскДоставка 55 demo login is development-only and uses the visible code `demo`; production demo access requires an explicit `OD_DEMO_PASSWORD`.
- ОмскДоставка 55 stores delivery proof photos in Google Cloud Storage through `GCS_BUCKET` and the runtime service identity, or in S3 when all four `S3_*` settings are configured; local-disk uploads are temporary in production.
- The ОмскДоставка 55 preview combines frontend, API, and health routes in one managed service to stay within the workspace workflow limit.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
