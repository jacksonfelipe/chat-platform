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
```