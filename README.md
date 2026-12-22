# FinançasPro (`controllerforgasts`)

Aplicação web full-stack para controle financeiro pessoal (entradas, saídas, saldo, categorias personalizadas e gráficos), construída com **FastAPI**, **SQLAlchemy**, **PostgreSQL + Supabase Auth** e frontend em **HTML, CSS e JavaScript**.

---

## O que já está em funcionamento

### Autenticação e Conta (Supabase Auth + fallback local)
- **Cadastro e Login** via **Supabase Auth** (`@supabase/supabase-js@2`), com confirmação por e-mail e fallback automático para autenticação local (`bcrypt` + JWT) caso as variáveis do Supabase não estejam configuradas.
- **Recuperação de senha** (`Esqueceu a senha?`): envia link de redefinição via Supabase e abre a tela **Definir nova senha** ao retornar pelo link (`PASSWORD_RECOVERY`).
- **Botão fixo de visualizar senha** (`👁️` / `🙈`) no formulário de acesso.
- **Proteção de rotas**: o backend valida o token Bearer do Supabase em `/auth/v1/user` e cria/vincula automaticamente o usuário na tabela `users`.

### Painel Financeiro (Dashboard)
- **Cards de resumo**: cálculo automático de **Total Entradas**, **Total Saídas** e **Saldo Líquido**.
- **CRUD completo de transações** (entradas e saídas):
  - Criar lançamento (`POST /transacoes/`).
  - Listar lançamentos do usuário logado do mais recente para o mais antigo (`GET /transacoes/`).
  - Editar qualquer entrada ou saída (`PUT /transacoes/{id}`) pelo botão **✏️** na tabela.
  - Excluir lançamento (`DELETE /transacoes/{id}`) pelo botão **🗑️**.
- **Gráfico de distribuição (Chart.js)**: gráfico de rosca exibindo **entradas em tons de verde** e **saídas em tons de vermelho**, agrupadas por categoria.
- **Exportação**: botão **Exportar CSV** para baixar o histórico de transações.
- **Status da conexão**: badge no topo indicando `API Online` ou `API Offline`.

### Categorias Personalizadas e Perfil
- **8 categorias padrão** + criação e exclusão de **categorias personalizadas** (`GET /categorias/`, `POST /categorias/`, `DELETE /categorias/{id}`) salvas por usuário no banco.
- **Atalho rápido (`➕`)** ao lado do campo de categoria no Dashboard e gerenciador completo na aba **🏷️ Categorias**.
- **Aba Meu Perfil**: exibe nome, e-mail e URL da API conectada.

---

## Como funciona

### 1. Backend (`backend/`)
- **FastAPI** ([backend/src/main.py](backend/src/main.py)): expõe a API REST, configura `CORSMiddleware`, trata exceções globais preservando headers de CORS, entrega a configuração pública do Supabase em `GET /config` e serve o frontend em `/app`.
- **Banco de dados** ([backend/src/database.py](backend/src/database.py) e [backend/src/models.py](backend/src/models.py)):
  - Tabelas `users`, `gastos` e `categorias` gerenciadas via **SQLAlchemy**.
  - Conecta ao **PostgreSQL do Supabase** via `DATABASE_URL` (driver `postgresql+psycopg2://`), com fallback automático para **SQLite** local (`financas.db`) caso o banco remoto esteja indisponível.
- **Segurança** ([backend/src/security.py](backend/src/security.py)): validação de tokens do Supabase Auth, além de hash `bcrypt` e JWT (`HS256`) para modo local.

### 2. Frontend (`frontend/`)
- **Configuração dinâmica** ([frontend/javascript/utils.js](frontend/javascript/utils.js)): detecta automaticamente se está rodando localmente (`http://127.0.0.1:8000`) ou em produção (Render) e busca `SUPABASE_URL` e `SUPABASE_ANON_KEY` em `GET /config`.
- **Autenticação** ([frontend/javascript/script.js](frontend/javascript/script.js)): gerencia login, cadastro, recuperação de senha e exibição da senha.
- **Painel** ([frontend/javascript/painel.js](frontend/javascript/painel.js)): sincroniza cards, tabela, gráfico, categorias personalizadas e exportação CSV.

---

## Estrutura do projeto

```text
CONTROLEFORGASTOS/
├── backend/
│   ├── .env
│   ├── requirements.txt
│   └── src/
│       ├── config.py
│       ├── database.py
│       ├── main.py
│       ├── models.py
│       ├── schemas.py
│       ├── security.py
│       └── routers/
│           ├── financial.py
│           └── users.py
├── frontend/
│   ├── index.html
│   ├── painel.html
│   ├── css/
│   │   ├── auth.css
│   │   └── painel.css
│   └── javascript/
│       ├── painel.js
│       ├── script.js
│       └── utils.js
└── README.md
```

---

## Configuração (`.env`)

No arquivo `backend/.env` (e nas variáveis de ambiente em produção), configure:

```env
DATABASE_URL=postgresql://...
SUPABASE_URL=https://seu-projeto.supabase.co
SUPABASE_ANON_KEY=sua_chave_publica_supabase
SECRET_KEY=sua_chave_secreta
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
```

> **Nota (Supabase):** em **Authentication → URL Configuration**, adicione `http://127.0.0.1:8000/app/index.html` (e `http://127.0.0.1:8000/**`) nas URLs de redirecionamento para que links de confirmação e recuperação de senha retornem para a aplicação.

---

## Como executar localmente

No PowerShell, dentro da pasta `backend`:

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn src.main:app --reload
```

Depois, abra no navegador:

- **Aplicação (Login / Painel):** `http://127.0.0.1:8000/app/index.html`
- **Status da API:** `http://127.0.0.1:8000/`
- **Documentação interativa (Swagger):** `http://127.0.0.1:8000/docs`

---

## Principais endpoints da API

| Método | Rota | Autenticação | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Pública | Redireciona para `/app/index.html` |
| `GET` | `/health` | Pública | Status da API, modo do banco e Supabase Auth |
| `GET` | `/config` | Pública | Configuração pública do Supabase para o frontend |
| `POST` | `/usuarios/` | Pública | Cadastro local (fallback sem Supabase) |
| `POST` | `/usuarios/login` | Pública | Login local com JWT (fallback sem Supabase) |
| `GET` | `/categorias/` | Bearer Token | Lista categorias padrão e personalizadas do usuário |
| `POST` | `/categorias/` | Bearer Token | Cria nova categoria personalizada |
| `DELETE` | `/categorias/{id}` | Bearer Token | Remove uma categoria personalizada |
| `GET` | `/transacoes/` | Bearer Token | Lista transações do usuário logado |
| `POST` | `/transacoes/` | Bearer Token | Cria nova entrada ou saída |
| `PUT` | `/transacoes/{id}` | Bearer Token | Atualiza uma transação existente |
| `DELETE` | `/transacoes/{id}` | Bearer Token | Remove uma transação |
