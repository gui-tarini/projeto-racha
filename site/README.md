# Site público do Racha

Página estática do projeto para o hackathon: HTML e CSS, sem build, sem
JavaScript e sem dependências. Não compartilha nada em tempo de execução com
`app/`; as cores e as imagens da marca são **cópias**, então mudanças na
identidade precisam ser repetidas aqui.

```text
site/
├── index.html           # todo o conteúdo da página
├── estilo.css           # cores de app/src/constants/racha.ts
├── img/
│   ├── racha-logo.png   # cópia de app/assets/images/
│   ├── racha-icon.png   # cópia; ícone da aba
│   └── mesa.svg         # ilustração original da mesa
└── README.md
```

## Ver no computador

Abra `index.html` no navegador. Não é preciso servidor.

## Publicar em HTTPS

As três opções abaixo entregam HTTPS automaticamente.

### Netlify (mais rápido, sem Git)

1. Entre em <https://app.netlify.com/drop>.
2. Arraste a pasta `site/` e faça login para o endereço não expirar.

Cada atualização exige arrastar a pasta de novo.

### Vercel

1. Em <https://vercel.com/new>, importe o repositório.
2. **Root Directory:** `site`. **Framework Preset:** Other. Sem comando de build.
3. Faça o deploy. Novos commits publicam sozinhos.

### GitHub Pages

A opção "Deploy from a branch" só aceita a raiz ou `/docs`. Para publicar
`site/`, é preciso um workflow:

1. Em **Settings → Pages → Source**, escolha **GitHub Actions** (exige permissão
   de administrador no repositório).
2. Crie `.github/workflows/pages.yml` com o conteúdo abaixo e leve para a `main`.

```yaml
name: Publicar site
on:
  push:
    branches: [main]
    paths: ['site/**', '.github/workflows/pages.yml']
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  publicar:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deploy.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: site
      - id: deploy
        uses: actions/deploy-pages@v4
```

## Revisar antes do deploy

Procure por `CONFIGURAR` em `index.html`.

- Link do repositório (três botões/links e o comando `git clone`). Confirme que
  quem avalia consegue acessá-lo.
- Nomes da equipe e iniciais; incluir o nome do hackathon, se quiserem.
- `og:url`, `og:image` e `canonical`: descomentar com o endereço final.
- Ilustração `img/mesa.svg`: trocar por foto própria, se houver autorização de
  quem aparece. Ajustar `width`, `height` e `alt`.
- Textos sobre o estado do projeto ("validação em aparelho pendente", "não há
  link de instalação"): atualizar quando deixarem de ser verdade.

Depois de publicar, abra o endereço no celular e teste os links.
