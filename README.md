```markdown
# chat-platform

Projeto MVP da plataforma de chat multi-tenant.

Conteúdo:
- openapi.yaml - especificação inicial da API
- schema.sql - DDL inicial do banco
- docker-compose.yaml - serviços para desenvolvimento (app, postgres, redis, minio)
- backend/ - skeleton Node.js + TypeScript com Socket.IO
- handlers/webhook/stripe.example.js - exemplo de handler de webhook Stripe
- python_fastapi/ - skeleton FastAPI (opcional)

Como rodar localmente (exemplo):
1. Copie .env.example para .env e preencha as variáveis (DATABASE_URL, STRIPE_SECRET_KEY etc).
2. docker-compose up --build
3. cd backend && npm install && npm run dev

Stripe:
- Configure o webhook apontando para /v1/payments/webhook (use ngrok em dev).
- Configure metadata.tenant_id no checkout session para vincular o pagamento a um tenant.

Para criar o repositório e commitar (exemplo com GitHub CLI):
$ git init
$ git add .
$ git commit -m "initial commit"
$ gh repo create jacksonfelipe/chat-platform --private --source=. --remote=origin --push

Se não usar GH CLI, crie o repo no GitHub e depois:
$ git remote add origin git@github.com:jacksonfelipe/chat-platform.git
$ git push -u origin main

Segredos:
- NÃO commit suas chaves. Use GitHub Secrets para CI ou .env no servidor.

## Required repository Secrets (for production workflows)

The `inject-env.yml` workflow builds a `.env.production` file from repository secrets. You must add the following Secrets under **Settings → Secrets → Actions**:

- `DB_PASS` - Postgres password used by the production DB
- `JWT_SECRET` - JWT signing secret
- `STRIPE_SECRET_KEY` - Stripe secret key (live)
- `STRIPE_WEBHOOK_SECRET` - Stripe webhook signing secret
- `SENDGRID_API_KEY` - SendGrid API key
- `BILLING_NOTIFY_EMAIL` - Email to receive billing notifications
- `NOTIFY_FROM` - From address for notification emails
- `MINIO_ROOT_USER` - MinIO root user (if using MinIO in production)
- `MINIO_ROOT_PASSWORD` - MinIO root password

Note: The workflow will fail if the secrets are not provided. Do not store secret values in repository files.

## Backups and migration safety

- Always take a backup before running migrations in production. Use the `PG backup` workflow (`.github/workflows/pg_backup.yml`) to create a dump and download the artifact.
- Verify the backup using `scripts/backup-check.sh`.
- Migrations should be applied in a controlled window with rollback instructions prepared. Keep migration scripts reversible where possible and test restores periodically.

Example rollback checklist:
1. Create backup (pg_dump) and verify artifact.
2. Run migration in staging and validate.
3. Apply migration to production during maintenance window.
4. If migration fails, run the rollback migration script (if available) or restore from backup and retry.
```