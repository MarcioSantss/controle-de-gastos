# FinançasPro (`controllerforgasts`)

Aplicação web full-stack para controle financeiro pessoal (entradas, saídas, saldo e distribuição por categorias), com backend em **FastAPI** e frontend em **HTML, CSS e JavaScript**.

---

## O que já está em funcionamento

- **Autenticação de usuários**:
  - Cadastro de nova conta (`POST /usuarios/`) com senha criptografada via `bcrypt`.
  - Login (`POST /usuarios/login`) com geração de **token JWT** (`python-jose`, algoritmo `HS256`).
  - Proteção das rotas privadas exigindo `Authorization: Bearer <token>`.
- **Painel financeiro (Dashboard)**:
  - **Cards de resumo**: cálculo automático de **Total Entradas**, **Total Saídas** e **Saldo Líquido**.
  - **Lançamentos (CRUD completo)**:
    - Criar entrada ou saída (`POST /transacoes/`).
    - Listar lançamentos do usuário logado ordenados do mais recente para o mais antigo (`GET /transacoes/`).
    - Editar qualquer lançamento existente, entrada ou saída (`PUT /transacoes/{id}`), clicando no botão **✏️** na tabela.
    - Excluir lançamento (`DELETE /transacoes/{id}`) pelo botão **🗑️**.
  - **Gráfico de distribuição (Chart.js)**: gráfico de rosca exibindo **entradas em tons de verde** e **saídas em tons de vermelho**, agrupadas por categoria.
  - **Exportação**: botão **Exportar CSV** para baixar o histórico de transações.
  - **Abas auxiliares**: visualização das categorias disponíveis (`GET /categorias/`) e dos dados do usuário logado na aba **Meu Perfil**.
  - **Indicador de conexão**: badge no topo do painel mostrando `API Online` ou `API Offline`.

---

## Como funciona

### 1. Backend (`backend/`)
- **FastAPI** ([backend/src/main.py](backend/src/main.py)) expõe as rotas da API, configura o `CORSMiddleware`, trata exceções globais e também serve os arquivos estáticos do frontend na rota `/app`.
- **Banco de dados** ([backend/src/database.py](backend/src/database.py)):
  - Utiliza **SQLAlchemy** com as tabelas `users` e `gastos` ([backend/src/models.py](backend/src/models.py)).
  - Lê `DATABASE_URL` do arquivo `.env` ([backend/src/config.py](backend/src/config.py)).
  - Em ambiente local usa **SQLite** (`financas.db`) e, caso uma URL PostgreSQL configurada falhe ao conectar, faz fallback automático para SQLite local para evitar indisponibilidade.
- **Segurança** ([backend/src/security.py](backend/src/security.py)):
  - Hash e verificação de senhas com `bcrypt`.
  - Criação e validação de tokens JWT com expiração configurável (`ACCESS_TOKEN_EXPIRE_MINUTES`).

### 2. Frontend (`frontend/`)
- **Detecção automática de ambiente** ([frontend/javascript/utils.js](frontend/javascript/utils.js)):
  - Quando aberto localmente (`127.0.0.1`, `localhost` ou `file://`), envia requisições para `http://127.0.0.1:8000`.
  - Em produção, aponta para a URL do Render configurada.
- **Sessão no navegador**: armazena token, nome e e-mail no `localStorage` após o login. Se o token expirar ou for inválido (`401`), redireciona para a tela de login (`index.html`).
- **Painel** ([frontend/javascript/painel.js](frontend/javascript/painel.js)): sincroniza formulário, cards, tabela e gráfico a cada criação, edição ou exclusão.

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

## Como executar localmente

No PowerShell, a partir da pasta raiz do projeto (`CONTROLEFORGASTOS`):

```powershell
cd backend; .\.venv\Scripts\python.exe -m uvicorn src.main:app --host 127.0.0.1 --port 8000 --reload
```

Depois, abra no navegador:

- **Aplicação (Login / Painel):** `http://127.0.0.1:8000/app/index.html`
- **Status da API:** `http://127.0.0.1:8000/`
- **Documentação interativa (Swagger):** `http://127.0.0.1:8000/docs`

---

## Principais endpoints da API

| Método | Rota | Autenticação | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Pública | Verifica status da API e do banco |
| `POST` | `/usuarios/` | Pública | Cadastra novo usuário |
| `POST` | `/usuarios/login` | Pública | Autentica usuário e retorna token JWT |
| `GET` | `/categorias/` | Bearer JWT | Lista categorias disponíveis |
| `GET` | `/transacoes/` | Bearer JWT | Lista transações do usuário logado |
| `POST` | `/transacoes/` | Bearer JWT | Cria nova entrada ou saída |
| `PUT` | `/transacoes/{id}` | Bearer JWT | Atualiza uma transação existente |
| `DELETE` | `/transacoes/{id}` | Bearer JWT | Remove uma transação |
