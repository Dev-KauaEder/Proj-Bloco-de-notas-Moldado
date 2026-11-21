# Meu Espaço Pessoal — Backend + React/Vite

Projeto inicial executável com **Node.js/Express**, **React + Vite** e **PostgreSQL no Neon**.

## O que já está incluído

- Cadastro (nome, e-mail e senha), login pelo nome ou e-mail, logout e consulta da conta.
- Cookies HttpOnly: token de acesso de **10 minutos** e token de renovação de até **7 dias**; refresh rotativo e armazenamento de hash do refresh no banco.
- Bloqueio temporário de conta após sete tentativas consecutivas de senha incorreta.
- Recuperação de senha por código numérico de seis dígitos, válido por dez minutos e cinco tentativas. **Requer SMTP configurado.**
- Categorias pessoais e seis categorias iniciais criadas ao cadastrar.
- Notas: criar, pesquisar, editar, excluir, fixar, favoritar, categorizar.
- Diário: criar, editar, excluir, pesquisar, filtrar por mês, humor e um registro por data.
- Planner semanal: criar, editar, concluir e excluir tarefas, separadas por semana iniciada na segunda-feira.
- Dashboard com resumos de notas, diário e tarefas da semana.
- Perfil: trocar nome e senha; trocar senha encerra todas as sessões.
- Dados persistidos **somente no PostgreSQL**. Não há armazenamento de registros em `localStorage`.

## 1. Preparar o computador

Instale **Node.js 22 (LTS compatível)** e **VS Code**. O instalador do Node também traz o `npm`.

Para verificar as instalações, abra o terminal do VS Code (**Terminal > Novo Terminal**) e digite:

```bash
node --version
npm --version
```

O terminal deverá mostrar os números das versões. Os comandos não precisam mostrar exatamente os mesmos números do computador usado para preparar este projeto.

## 2. Criar o banco Neon

1. Entre em https://console.neon.tech/ e crie ou escolha um projeto PostgreSQL.
2. Abra o **SQL Editor** do projeto Neon.
3. Abra o arquivo `backend/sql/schema.sql` no VS Code e copie **todo o conteúdo**.
4. Cole no SQL Editor do Neon e execute. **Execute uma única vez em um banco vazio.**
5. Na seção de conexão do Neon, copie a string de conexão PostgreSQL. Ela geralmente começa com `postgresql://`.
6. **Não compartilhe nem publique essa string**: ela inclui uma senha de acesso ao banco.

O schema exige PostgreSQL 15 ou superior devido à chave estrangeira que usa `ON DELETE SET NULL (category_id)`.

## 3. Configurar o backend

Entre na pasta `backend` pelo terminal:

```bash
cd backend
```

Instale as dependências:

```bash
npm install
```

Crie o arquivo `.env` dentro da pasta `backend`, copiando o conteúdo de `.env.example`.

No VS Code: botão direito sobre `.env.example` > **Copiar**, depois **Colar** e renomeie a cópia para `.env`.

Preencha ao menos:

```env
DATABASE_URL=postgresql://...SUA_STRING_DO_NEON...
JWT_SECRET=...um-segredo-aleatorio-longo-com-32-ou-mais-caracteres...
RESET_CODE_SECRET=...outro-segredo-aleatorio-diferente...
APP_ORIGIN=http://localhost:5173
```

**Importante:** não mantenha os valores demonstrativos do `.env.example` em uso real. Crie dois segredos diferentes, aleatórios e difíceis de adivinhar. Nunca envie o `.env` para o GitHub.

Para gerar um segredo seguro com Node.js, execute no terminal:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Execute duas vezes e use um resultado diferente para cada variável.

O envio de códigos por e-mail requer, além disso, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` e `SMTP_FROM` configurados com um serviço de envio de sua escolha. Sem SMTP, o restante da aplicação funciona, mas a recuperação de senha não poderá enviar códigos.

Inicie o servidor:

```bash
npm run dev
```

O terminal deverá mostrar a API em `http://localhost:3000`. Você pode abrir `http://localhost:3000/api/health` no navegador e verificar a resposta `{"data":{"status":"ok"}}`. Esse endereço verifica a API, não a conexão com o banco.

**Mantenha esse terminal aberto.**

## 4. Iniciar o frontend React

No VS Code, abra **outro terminal** e vá até a pasta `frontend` do projeto. Se seu terminal estiver na raiz do projeto:

```bash
cd frontend
```

Depois execute:

```bash
npm install
npm run dev
```

Abra o endereço mostrado pelo Vite, normalmente:

**http://localhost:5173**

Crie uma conta na tela de cadastro. Essa operação precisa do backend rodando e do Neon configurado, pois gravará sua conta e as seis categorias padrão no banco.

### Observação sobre `cd`

`cd` significa *change directory* (mudar de pasta). Se você estiver no terminal dentro de `backend`, para ir à pasta `frontend` use `cd ../frontend`. O `..` significa subir uma pasta.

## 5. Caminho dos dados

```text
Navegador (localhost:5173)
    -> React faz fetch('/api/...')
    -> Vite encaminha /api ao Express (localhost:3000)
    -> Express valida login e os dados
    -> Express consulta/atualiza Neon PostgreSQL
    -> JSON retorna ao React
```

O navegador **nunca** recebe `DATABASE_URL`. A senha do banco fica somente em `backend/.env` durante o desenvolvimento.

## 6. Endpoints principais

| Método | Endereço | Descrição |
|---|---|---|
| POST | `/api/auth/register` | Cadastrar e entrar |
| POST | `/api/auth/login` | Entrar com `identifier` e `password` |
| POST | `/api/auth/refresh` | Renovar sessão |
| POST | `/api/auth/logout` | Encerrar sessão |
| GET | `/api/auth/me` | Conta autenticada |
| POST | `/api/auth/forgot-password` | Enviar código (SMTP necessário) |
| POST | `/api/auth/reset-password` | Redefinir senha |
| GET/PATCH | `/api/users/me` | Consultar/alterar nome |
| PATCH | `/api/users/me/password` | Alterar senha |
| GET/POST | `/api/categories` | Listar/criar categorias |
| GET/PATCH/DELETE | `/api/categories/:id` | Consultar/alterar/excluir categoria |
| GET/POST | `/api/notes` | Listar/criar notas |
| GET/PATCH/DELETE | `/api/notes/:id` | Consultar/alterar/excluir nota |
| GET/POST | `/api/diary` | Listar/criar registros do diário |
| GET/PATCH/DELETE | `/api/diary/:id` | Consultar/alterar/excluir registro |
| GET/POST | `/api/planner` | Listar/criar tarefas semanais |
| GET/PATCH/DELETE | `/api/planner/:id` | Consultar/alterar/excluir tarefa |
| GET | `/api/dashboard` | Resumo da conta |

A listagem do Planner requer `week_start_date=AAAA-MM-DD`, sendo uma segunda-feira. Exemplos:

```text
GET /api/planner?week_start_date=2026-11-23
POST /api/planner
PATCH /api/planner/12
```

## 7. Organização de pastas

```text
meu-espaco-pessoal/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── sql/
│   │   └── schema.sql
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── lib/                 # Conexão, tokens, validação, e-mail, erros
│       ├── middleware/          # Proteção de origem
│       └── routes/              # Recursos da API
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── api.js
│       ├── styles.css
│       ├── components/
│       └── pages/
├── .gitignore
└── README.md
```

## 8. Limitações atuais e próximos passos

Este é um **primeiro pacote de código**, não uma implantação de produção já testada. A instalação `npm install`, o build React e os testes com um banco Neon real ainda precisam ser executados no seu ambiente. Os arquivos JavaScript do backend passaram por validação de sintaxe local.

Antes da publicação na Vercel, ainda é necessário:

1. Adaptar o backend Express para o modelo de execução Serverless da Vercel e definir o roteamento do mesmo domínio.
2. Substituir a limitação de requisições em memória por controle distribuído/persistente adequado ao ambiente Serverless.
3. Configurar SMTP de recuperação de senha e testar fluxo de entrega.
4. Executar testes reais com Neon (cadastro, login, refresh, recuperação, autorização entre contas, CRUD e Planner).
5. Revisar proteção contra CSRF/Origin no domínio final, rotação de refresh e comportamento sob concorrência.
6. Refinar a interface React a partir do protótipo visual original; esta entrega usa uma estrutura visual funcional reimplementada, não uma conversão pixel a pixel do HTML original.
7. O frontend inicial lista até 100 registros por módulo e faz algumas buscas localmente; para grandes volumes, integrar paginação e pesquisa no servidor.
8. Definir a estratégia futura de PWA (manifest e service worker); **instalação como PWA e acesso offline ainda não foram configurados**.
9. O resumo semanal do dashboard utiliza o fuso `America/Maceio`; se for necessário suportar usuários em outros fusos, usar o fuso configurado por usuário.

## 9. Cuidados essenciais

- Não rode o SQL de criação duas vezes no mesmo banco: as tabelas já existirão. Evoluções posteriores devem usar migrações.
- Nunca digite credenciais reais em arquivos publicados no GitHub.
- Nunca conecte o React diretamente ao Neon usando `DATABASE_URL`.
- Para copiar no terminal do VS Code, geralmente use **Ctrl+C / Ctrl+V** no Windows ou **Cmd+C / Cmd+V** no macOS; para interromper o servidor no terminal, pressione **Ctrl+C**.
- O frontend usa cookies de sessão enviados com `credentials: 'include'`; o backend recebe requisições locais do frontend por meio do proxy do Vite.
