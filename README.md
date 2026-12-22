# K.O.R.V.O.

**Kosmos Optimization, RocketPy, Variance & Observations** — Aplicativo Android e catálogo público de dados RocketPy da **Kosmos Rocketry** ([matheuskodes/KORVO](https://github.com/matheuskodes/KORVO)).

## Estrutura principal

- `foguetes/`: catálogo oficial consultado online pelo aplicativo (`https://raw.githubusercontent.com/matheuskodes/KORVO/main/foguetes/catalogo.json`); os pacotes baixados ficam salvos no celular para operação offline.
- `public/foguetes/`: cópia incorporada ao APK para o primeiro uso offline. É sincronizada automaticamente a partir de `foguetes/` antes de compilar.
- `app/`, `components/`, `lib/`, `android/`: código-fonte do aplicativo React/Capacitor e projeto nativo Android.
- `.github/workflows/validar-catalogo.yml`: valida automaticamente manifestos e arquivos obrigatórios a cada alteração em `foguetes/`.
- `.github/workflows/publicar-apk.yml`: compila, assina e publica o APK em **Releases** automaticamente ao enviar uma tag `vX.Y.Z` (ou ao clicar em *Run workflow* na aba Actions).
- `docs/FOGUETES-E-RELEASES.md`: guia técnico do catálogo de foguetes e geração do APK.
- `docs/GUIA-PUBLICAR-FOGUETE-E-CONFIGURAR-SECRETS.md`: passo a passo completo para publicar foguetes novos (ex.: Calliope) e cadastrar os 4 secrets de assinatura no GitHub.

## Como funcionam as duas atualizações automáticas

1. **Novos foguetes ou ajustes de dados RocketPy (sem gerar novo APK):**
   Crie ou edite `foguetes/<id>/` (ex.: `foguetes/calliope/`), rode `node scripts/sync-rocket-catalog.mjs` e `node scripts/validate-rocket-catalog.mjs`, e envie o commit para `main`. Ao abrir o K.O.R.V.O. com internet, o app detecta o pacote novo/atualizado e baixa para uso offline.
2. **Nova versão do aplicativo (APK):**
   Aumente `versionCode` e atualize `versionName` em `android/app/build.gradle`, envie para `main` e publique a tag correspondente (ex.: `v2.0.1`) — ou acione o workflow **Gerar e publicar APK K.O.R.V.O.** manualmente na aba **Actions**. O aplicativo instalado nos celulares consulta `releases/latest` e exibe o aviso para baixar a nova versão.

## Secrets necessários no GitHub (`Settings → Secrets and variables → Actions`)

- `ANDROID_RELEASE_KEYSTORE_BASE64`: arquivo oficial `kosmos-mari-release.jks` convertido para Base64.
- `ANDROID_RELEASE_STORE_PASSWORD`: senha do arquivo `.jks`.
- `ANDROID_RELEASE_KEY_PASSWORD`: senha da chave/alias.
- `ANDROID_RELEASE_KEY_ALIAS`: `kosmos-mari-release`.

## Segurança da assinatura Android

Nunca envie ao GitHub arquivos `.jks`, `.keystore`, `android/keystore.properties`, senhas ou `local.properties`. A pasta `android/signing/` é estritamente local e ignorada pelo `.gitignore`.
