# Nook

**Diário, notas e planos em um só lugar.**

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-404040?style=flat-square&logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-336791?style=flat-square&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

## Sobre o projeto

Nook é uma aplicação multiplataforma de produtividade, organização e registro pessoal, desenvolvida para proporcionar um ambiente digital simples, acolhedor e intuitivo.

A plataforma reúne ferramentas de anotações, diário digital, acompanhamento de humor e planejamento semanal, permitindo que o usuário organize suas ideias, registre experiências, acompanhe sua rotina e planeje suas atividades em um único ambiente.

Com uma identidade visual cartunesca minimalista, a aplicação oferece temas claro e escuro, navegação responsiva e uma experiência adaptada para computadores, tablets e dispositivos móveis.

Sua proposta como Progressive Web App (PWA) permite a instalação diretamente pelo navegador, proporcionando uma experiência semelhante à de um aplicativo convencional, sem depender de lojas de aplicativos.

Mais do que uma ferramenta de produtividade, Nook busca oferecer um espaço digital para organizar pensamentos, acompanhar momentos e construir uma rotina mais consciente.

## Funcionalidades

| Funcionalidade | Descrição |
|---|---|
| Dashboard | Visão geral dos registros, atividades e progresso pessoal. |
| Bloco de notas | Criação e organização de notas, com categorias, pesquisa, favoritos e fixação. |
| Diário digital | Registro de experiências, pensamentos e estados emocionais. |
| Curva de Serenidade | Acompanhamento visual das variações de humor ao longo do tempo. |
| Planner semanal | Planejamento de tarefas e acompanhamento do progresso semanal. |
| Quick Wins | Identificação de pequenas conquistas e incentivo à produtividade. |
| Folha de Foco | Organização de prioridades e concentração. |
| Modo Silêncio Visual | Redução de distrações presentes na interface. |
| Personalização | Temas claro e escuro Nord, com preferências individuais. |
| Orientações contextuais | Dicas de utilização apresentadas de maneira gradual e não intrusiva. |
| Autenticação | Cadastro, login, gerenciamento de sessões e recuperação de senha por e-mail. |
| PWA | Instalação pelo navegador e acesso multiplataforma. |

## Tecnologias utilizadas

| Camada | Tecnologias |
|---|---|
| Linguagens | JavaScript, HTML5, CSS3, SQL e PL/pgSQL |
| Frontend | React, Vite, React Router e Lucide React |
| Backend | Node.js, Express.js, Zod e node-postgres |
| Banco de dados | PostgreSQL |
| Autenticação | JWT, jose e bcryptjs |
| PWA | Service Worker e Web App Manifest |
| Comunicação | API REST e Fetch API |
| Serviço de e-mail | Nodemailer e Brevo |
| Infraestrutura | Vercel e Neon |

## Arquitetura

A aplicação utiliza uma arquitetura cliente-servidor, com separação entre interface, regras de negócio e persistência de dados.

```mermaid
flowchart TD
    A[Usuário] --> B[Frontend - React]
    B --> C[Backend - Node.js e Express]
    C --> D[(PostgreSQL - Neon)]
    C --> E[Brevo - E-mail]
```

O frontend e o backend possuem publicações independentes no Vercel e se comunicam por meio de uma API REST.

## Segurança e privacidade

O Nook utiliza mecanismos de autenticação, proteção de senhas, validação de dados e controle de acesso individualizado.

As informações pessoais são armazenadas em um banco de dados em nuvem, com separação dos registros por usuário e gerenciamento de sessões autenticadas.

## Status do projeto

Em produção e desenvolvimento contínuo.

## Acesso à aplicação

[Acessar Nook](https://proj-bloco-de-notas-moldado-weoc.vercel.app/)

## Desenvolvedor

**Kauã Eder**

[GitHub — Dev-KauaEder](https://github.com/Dev-KauaEder)

---

**Nook — Diário, notas e planos em um só lugar.**
