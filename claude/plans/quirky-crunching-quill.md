# Plano: Autenticação JWT para API Flask + PostgreSQL

## Contexto
Implementar um sistema de autenticação stateless baseado em JWT para uma nova API Python
com Flask, usando PostgreSQL para armazenar usuários e senhas com hash bcrypt.
O objetivo é ter registro, login, renovação de token e rotas protegidas funcionando
de forma segura e reutilizável.

---

## Estrutura de Arquivos

```
flask-api-auth/
├── app/
│   ├── __init__.py          # App factory (create_app)
│   ├── config.py            # Configs por ambiente (dev/prod)
│   ├── extensions.py        # Instâncias de db, jwt, migrate
│   ├── models/
│   │   └── user.py          # Modelo User (SQLAlchemy)
│   ├── auth/
│   │   ├── __init__.py      # Blueprint auth
│   │   ├── routes.py        # Endpoints de auth
│   │   └── schemas.py       # Validação de entrada (marshmallow)
│   └── utils/
│       └── decorators.py    # @token_required (proteção de rotas)
├── migrations/              # Alembic (via flask-migrate)
├── .env                     # Variáveis de ambiente (nunca comitar)
├── requirements.txt
└── run.py                   # Entrypoint
```

---

## Dependências (requirements.txt)

```
flask
flask-sqlalchemy
flask-migrate
flask-jwt-extended
psycopg2-binary
bcrypt
python-dotenv
marshmallow
```

---

## Componentes e Implementação

### 1. Configuração (`app/config.py`)
- `DATABASE_URL` lida do `.env` via `python-dotenv`
- `JWT_SECRET_KEY` lida do `.env`
- `JWT_ACCESS_TOKEN_EXPIRES = 15min`
- `JWT_REFRESH_TOKEN_EXPIRES = 7 days`

### 2. Modelo User (`app/models/user.py`)
Campos:
- `id` (UUID ou serial)
- `email` (unique, not null)
- `password_hash` (text, not null)
- `created_at`

Métodos:
- `set_password(plain)` → bcrypt hash
- `check_password(plain)` → verifica hash

### 3. Endpoints (`app/auth/routes.py`)

| Método | Rota            | Descrição                               | Protegida |
|--------|-----------------|-----------------------------------------|-----------|
| POST   | /auth/register  | Cria usuário (email + senha)            | Não       |
| POST   | /auth/login     | Retorna access + refresh token          | Não       |
| POST   | /auth/refresh   | Renova access token via refresh token   | Refresh   |
| POST   | /auth/logout    | Revoga token (blocklist no DB)          | Access    |
| GET    | /auth/me        | Retorna dados do usuário logado         | Access    |

### 4. Proteção de Rotas (`app/utils/decorators.py`)
Usar o decorator `@jwt_required()` do `flask-jwt-extended`.
Para rotas de negócio fora do blueprint auth, importar e aplicar o mesmo decorator.

### 5. Revogação de Token (Blocklist)
- Tabela `token_blocklist` com campo `jti` (JWT ID) e `revoked_at`
- Callback `@jwt.token_in_blocklist_loader` verifica o jti a cada request
- Popular na rota `/auth/logout`

---

## Fluxo de Autenticação

```
[POST /auth/register]
  └─ Valida email/senha → Hash bcrypt → Salva no PostgreSQL → 201

[POST /auth/login]
  └─ Busca user por email → Verifica hash → Gera access + refresh token → 200

[Request em rota protegida]
  └─ Header: Authorization: Bearer <access_token>
  └─ flask-jwt-extended valida assinatura + expiração + blocklist

[POST /auth/refresh]
  └─ Header: Authorization: Bearer <refresh_token>
  └─ Retorna novo access token → 200

[POST /auth/logout]
  └─ Adiciona jti do token atual na blocklist → 200
```

---

## Segurança

- Senhas NUNCA armazenadas em texto plano (bcrypt com salt automático)
- `JWT_SECRET_KEY` forte e exclusivamente em variável de ambiente
- Access tokens de curta duração (15min), refresh de longa duração (7 dias)
- Revogação via blocklist para suporte a logout real
- HTTPS obrigatório em produção

---

## Verificação

1. `flask db init && flask db migrate && flask db upgrade` — cria tabelas
2. `POST /auth/register` com `{ "email": "...", "password": "..." }` → 201
3. `POST /auth/login` → recebe `access_token` e `refresh_token`
4. `GET /auth/me` com header `Authorization: Bearer <access_token>` → 200 com dados do user
5. `POST /auth/logout` → 200
6. `GET /auth/me` com mesmo token → 401 (token revogado)
7. `POST /auth/refresh` com `refresh_token` → novo `access_token`
