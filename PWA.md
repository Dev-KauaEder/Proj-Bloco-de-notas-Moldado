# PWA do Meu Espaço Pessoal

O frontend pode ser instalado como aplicativo pelos navegadores compatíveis. O acesso aos registros continua online: o PostgreSQL/Neon e a API permanecem como única fonte persistente dos dados pessoais.

## Recursos implementados

- Manifesto com nome, idioma, modo standalone, cores da identidade visual e ícones.
- Ícones PNG para Android e desktop, ícone maskable e Apple Touch Icon, além de favicon SVG.
- Registro do Service Worker apenas no build de produção.
- Cache Storage limitado ao shell público e aos arquivos estáticos compilados pelo Vite.
- Página offline independente e aviso de conectividade na interface já aberta.
- Revalidação da sessão e recarga dos dados pela API quando o servidor volta a responder.
- Atualizações aplicadas pelo ciclo de vida nativo do Service Worker, sem recarga automática de páginas abertas.

## Arquivos

- `frontend/index.html`: manifesto, favicon, metadados para iOS e área segura.
- `frontend/public/manifest.webmanifest`: identidade e modo de exibição instalável.
- `frontend/public/icons/`: ícones da aplicação.
- `frontend/public/service-worker.js`: política de cache e navegação offline.
- `frontend/vite.config.js`: injeta no Service Worker a lista dos arquivos reais de cada build do Vite.
- `frontend/public/offline.html`: fallback offline sem dependências externas.
- `frontend/src/main.jsx`: registro do Service Worker somente em produção.
- `frontend/src/api.js` e `frontend/src/App.jsx`: falhas de conexão, sessão e aviso de conectividade.
- `frontend/src/components/Common.jsx`: recarga de dados React após reconexão.
- `frontend/public/meu-espaco-original.html`: aviso, preservação em memória e bloqueio das ações que dependem do servidor.

## Cache e proteção dos dados

- Navegações: Network First. Se não houver rede, a interface principal já aberta pode usar o HTML público em cache; novas aberturas recebem a página `offline.html`.
- HTML, CSS, JavaScript, manifesto, ícones e outros arquivos públicos do próprio frontend são preparados no cache durante a instalação. Os arquivos com hash gerados pelo Vite são enumerados em cada build, sem nomes versionados fixos.
- O cache possui versão calculada a partir do conteúdo do build. Na ativação, somente caches antigos com o prefixo desta aplicação são removidos.
- `/api/` e recursos de outras origens usam somente a rede com `cache: no-store`; não são gravados no Cache Storage. Dados pessoais não são copiados para LocalStorage, SessionStorage ou IndexedDB.
- Fontes externas não são armazenadas offline; o CSS usa fontes locais de sistema como alternativa.
- Uma sessão já carregada pode continuar exibindo dados que ainda estejam em memória. Ao recarregar ou abrir sem conexão, os dados pessoais não são recuperados de armazenamento local e não há autenticação offline.
- Operações de gravação, edição e exclusão continuam dependendo do servidor. Não há fila offline nem sincronização posterior.
- Os campos já abertos são mantidos durante a perda de conexão; a atualização dos dados carregados é adiada enquanto há um formulário em edição.

### Política HTTP do backend

O Service Worker não armazena respostas da API e envia essas requisições com `cache: no-store`. Na inspeção do código atual, `Cache-Control: no-store` aparece em alguns fluxos de autenticação, mas não foi encontrado um cabeçalho global para as demais respostas privadas da API. Como o backend e a hospedagem não foram alterados, recomenda-se avaliar e configurar `Cache-Control: private, no-store` para respostas com dados pessoais antes de considerar essa camada de proteção concluída.

## Como instalar

### Android

1. Abra a aplicação publicada por HTTPS no Chrome.
2. No menu do navegador, escolha **Instalar app** ou **Adicionar à tela inicial**.
3. Confirme e abra pelo ícone criado.

### iPhone ou iPad

1. Abra a aplicação publicada por HTTPS no Safari.
2. Toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.
3. Confirme o nome e abra pelo ícone criado.

### Computador

1. Abra a aplicação publicada por HTTPS em um navegador compatível, como Chrome ou Edge.
2. Use a opção **Instalar Meu Espaço Pessoal** apresentada pelo navegador ou no menu de instalação.

A disponibilidade e o texto exato desses comandos variam por dispositivo e navegador. Não há solicitação automática de instalação personalizada.

## Testes locais

O Service Worker não é registrado no servidor de desenvolvimento. Para testar o build de produção:

```sh
cd frontend
npm run build
npm run preview -- --host 127.0.0.1
```

Abra a URL local apresentada pelo Vite Preview. `localhost` é considerado contexto seguro por navegadores modernos. No painel Application/Aplicativo das ferramentas de desenvolvedor, verifique o manifesto, o estado do Service Worker e os caches. Em Network/Rede, confirme que as requisições `/api/` continuam em rede. Use a opção Offline do painel para testar a página offline e a preservação em memória; não use dados reais de produção para testes destrutivos.

## Atualizações

Cada build calcula uma versão de cache diferente e enumera os nomes efetivos dos arquivos do Vite. Um Service Worker novo segue o ciclo de atualização do navegador e aguarda as páginas controladas pela versão anterior serem fechadas; não força a recarga de uma tela aberta nem interrompe formulários. Após fechar as abas antigas e abrir novamente a aplicação online, o navegador ativa a versão preparada. A Vercel deve publicar os arquivos estáticos do diretório de build conforme sua configuração existente.

## Validação manual ainda necessária

Instalação pelo Android, Safari/iOS e computador, modo standalone em dispositivos reais, perda e retorno da internet em uma sessão de teste e atualização após nova implantação devem ser validados manualmente. Os testes locais não substituem a validação em dispositivos físicos nem uma revisão das políticas HTTP do backend.
