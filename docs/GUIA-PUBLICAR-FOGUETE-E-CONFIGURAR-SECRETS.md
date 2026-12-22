# Guia prático: adicionar um foguete e configurar a publicação do APK

Este guia usa o Calliope como exemplo. Os nomes e caminhos são exemplos concretos; os números de massa, dimensões, motor e recuperação do Atlas **não** devem ser usados no Calliope. Preencha-os com os dados revisados do foguete real.

## Entenda os dois tipos de atualização

**Dados do foguete** (curva do motor, curvas de arrasto, parâmetros e modelos 3D) são publicados em `foguetes/`. Quando o usuário abrir o app com internet, o catálogo remoto informa que existe um pacote novo e o app permite baixá-lo. Depois do download, o pacote fica no celular para uso offline. Não é preciso gerar APK se os dados usarem os tipos de componente e campos já suportados.

**Código ou recursos novos do aplicativo** exigem uma nova versão do APK. O workflow `publicar-apk.yml` compila e publica o APK quando uma tag `vX.Y.Z` é enviada. O app detecta a Release e apresenta o aviso de atualização.

## Formato dos arquivos do Calliope

A pasta ficará assim na raiz do repositório:

```text
foguetes/
├── catalogo.json
├── atlas/
├── deimos-ii/
└── calliope/
    ├── manifest.json
    ├── empuxo.eng
    ├── arrasto_on.csv
    ├── arrasto_off.csv
    ├── calliope.glb             # opcional: modelo completo
    ├── calliope_corpo.glb       # opcional: use se separar corpo e coifa
    ├── calliope_coifa.glb       # opcional: use se separar corpo e coifa
    └── foguete_rocketpy.py      # opcional: arquivo de referência
```

Os nomes podem ser diferentes. O que está em `manifest.json` precisa corresponder exatamente ao nome enviado, incluindo maiúsculas e minúsculas. O GitHub diferencia, por exemplo, `Empuxo.eng` de `empuxo.eng`.

O app precisa dos três arquivos de simulação: curva do motor `.eng`, arrasto com motor ligado `.csv` e arrasto com motor desligado `.csv`. Ele baixa os arquivos declarados no manifesto e cada arquivo deve ter menos de 32 MB. Modelos `.glb` são opcionais e também são armazenados no aparelho quando declarados. `foguete_rocketpy.py` pode ficar na pasta como documentação, mas o aplicativo não executa esse script: a simulação usa o manifesto, a curva `.eng`, os CSVs e o construtor RocketPy já incluído no APK.

## Adicionar Calliope pela primeira vez

### 1. Abrir uma cópia local conectada ao GitHub

Use o GitHub Desktop para abrir ou clonar `https://github.com/matheuskodes/KORVO` (no seu computador, a pasta `D:\Kosmos\Aerodinâmica\Aplicativo de Aerodinâmica\K.O.R.V.O` já está configurada como repositório local conectado a esse endereço: basta ir em **File → Add Local Repository…** no GitHub Desktop e selecionar essa pasta).

### 2. Criar uma pasta inicial a partir do Atlas

Abra o PowerShell na raiz do clone, onde estão `package.json`, `scripts/` e `foguetes/`. Com Node.js instalado, execute:

```powershell
node .\scripts\new-rocket-package.mjs calliope "Calliope" --from=atlas
```

O comando cria `foguetes/calliope/`, copia o manifesto e arquivos do Atlas como ponto de partida e inclui Calliope em `foguetes/catalogo.json` com versão inicial `0.1.0`. Não é necessário instalar as dependências do app para executar esse script. A cópia contém valores do Atlas e uma descrição de preenchimento; substitua-os antes de publicar.

### 3. Colocar os arquivos reais do Calliope

Copie os arquivos do veículo para `foguetes/calliope/`. O jeito mais simples é manter os três nomes que o comando criou e substituir o conteúdo:

- `empuxo.eng`: curva do motor real no formato `.eng` aceito pelo RocketPy.
- `arrasto_on.csv`: tabela de arrasto com motor ligado.
- `arrasto_off.csv`: tabela de arrasto com motor desligado.
- `calliope.glb`: opcional, modelo completo em GLB.
- `calliope_corpo.glb` e `calliope_coifa.glb`: opcionais, para modelos separados.
- `foguete_rocketpy.py`: opcional, apenas referência para a equipe; não é executado pelo app.

Se seus arquivos tiverem nomes diferentes, atualize o bloco `arquivos` em `foguetes/calliope/manifest.json`. Por exemplo, se você usar `Calliope_Proton.eng`, `drag_power_on.csv`, `drag_power_off.csv` e `calliope.glb`, deixe o bloco assim:

```json
"arquivos": {
  "motor": "Calliope_Proton.eng",
  "arrasto_ligado": "drag_power_on.csv",
  "arrasto_desligado": "drag_power_off.csv",
  "modelo_completo": "calliope.glb",
  "modelo_corpo": "",
  "modelo_coifa": ""
}
```

Não use esse exemplo sem conferir que os arquivos têm exatamente esses nomes e estão dentro da pasta `calliope/`.

### 4. Preencher o manifesto com os dados reais

Edite `foguetes/calliope/manifest.json` usando os dados dimensionais e de ensaio aprovados pela equipe. Os campos principais são:

- Identificação: `schema_version` permanece `1`; `id` deve ser `calliope`; `nome` é `Calliope`; `descricao` deve explicar a configuração e não pode conter `PREENCHER`.
- Compatibilidade: `rocketpy_version` deve continuar `1.13.0`, versão que está dentro do APK atual.
- Local de lançamento: `ambiente.latitude`, `longitude`, `elevacao_m`, `referencial` e `altura_maxima_m`.
- Arquivos: os caminhos relativos dos três arquivos obrigatórios e, quando existirem, dos modelos `.glb`.
- Propriedades do foguete: `raio_m`, massa, três momentos de inércia, centro de massa sem motor e orientação de coordenadas.
- Motor sólido: posição, massa seca, inércia seca, tempo de queima, grãos, densidade, raios, alturas, separação, centro de massa e dimensões do bocal/garganta.
- Componentes: os tipos aceitos atualmente são `nose`, `trapezoidal_fins`, `tail` e `rail_buttons`.
- Recuperação: paraquedas e gatilhos aceitos, por exemplo `apogee` ou uma altura numérica.
- Formulário: campos editáveis aceitos: `rocket_mass_kg`, `cg_from_tail_m`, `cg_reference_m`, `inertia_xx_kg_m2`, `inertia_zz_kg_m2`, `grain_density_kg_m3` e `grain_separation_m`.

O manifesto do Atlas em `foguetes/atlas/manifest.json` é um exemplo completo da estrutura. Use-o para entender a forma do JSON, mas substitua os valores físicos copiados. Coordenadas, unidades e posições precisam usar o mesmo referencial definido em `orientacao`; peça a alguém responsável pela modelagem para revisar o manifesto e as curvas antes da publicação.

O validador atual não aceita componentes ou campos novos. Se o Calliope exigir um componente RocketPy diferente, uma variável nova no formulário ou uma lógica especial do script `.py`, primeiro será preciso modificar o código do aplicativo e gerar uma nova versão do APK. Apenas enviar um arquivo Python ao catálogo não muda o simulador.

### 5. Sincronizar e validar o catálogo

Depois de preencher o manifesto e substituir os arquivos, rode estes comandos na raiz do projeto:

```powershell
node .\scripts\sync-rocket-catalog.mjs
node .\scripts\validate-rocket-catalog.mjs
```

O primeiro comando lê os manifestos das pastas e atualiza `foguetes/catalogo.json`. A entrada do Calliope deve ficar parecida com esta:

```json
{
  "id": "calliope",
  "nome": "Calliope",
  "versao_dados": "0.1.0",
  "manifesto": "calliope/manifest.json"
}
```

Não edite manualmente o `catalogo.json` se usar o comando de sincronização. O segundo comando deve terminar com `Catálogo válido: 3 foguetes.` Se mostrar erros, corrija-os antes de enviar. Esse passo verifica campos e presença dos arquivos, mas não verifica se as medições ou curvas estão fisicamente corretas.

### 6. Enviar os dados para o GitHub

No GitHub Desktop:

1. Abra a aba **Changes** e confira se aparecem `foguetes/calliope/...` e `foguetes/catalogo.json`.
2. Confirme que os arquivos são os certos e que não aparecem exclusões acidentais. Nunca inclua `.jks`, `.keystore`, senhas, `android/keystore.properties` ou `android/local.properties`.
3. Em **Summary**, escreva `Adiciona pacote de dados do Calliope`.
4. Clique **Commit to main** (ou faça commit na sua branch e abra um Pull Request para `main`).
5. Clique **Push origin**. Se usou Pull Request, faça o merge para `main` após a validação ficar verde.

O workflow `Validar catálogo de foguetes` inicia quando os arquivos em `foguetes/` mudam. Confira a aba **Actions** do repositório. Um check verde significa que o formato e os arquivos obrigatórios passaram pelo validador; não significa que o modelo físico foi certificado.

Quando o commit estiver em `main`, abra o app no celular com internet. O catálogo remoto deve mostrar Calliope e oferecer o botão de download. Baixe o pacote. Depois desligue a internet e confirme que o pacote baixado continua disponível para simulação. Um foguete ainda não baixado não pode ser obtido enquanto o telefone estiver offline.

## Atualizar dados existentes do Calliope

Se corrigir a curva do motor, os CSVs, os valores ou o modelo 3D, atualize a pasta `foguetes/calliope/` e aumente `versao_dados` no `manifest.json`. Exemplo:

```json
"versao_dados": "0.1.1"
```

Depois execute novamente:

```powershell
node .\scripts\sync-rocket-catalog.mjs
node .\scripts\validate-rocket-catalog.mjs
```

O catálogo terá a mesma versão `0.1.1`. Faça commit e push de `foguetes/calliope/` e `foguetes/catalogo.json`. Os usuários verão a atualização dos dados no app e poderão baixar a nova cópia. **Não crie tag de APK** para uma atualização que só altera dados dentro do formato suportado.

Convenção prática de versões de dados: `0.1.0` para o pacote inicial; aumente o último número (`0.1.1`) para correções ou dados revisados; aumente o número do meio (`0.2.0`) para uma revisão maior do pacote. O importante é a versão nova ser maior que a anterior.

## Configurar os secrets para publicar APKs

Secrets são valores que o GitHub guarda para um workflow usar sem exibir o conteúdo na página do repositório. O workflow já preparado espera quatro secrets com estes nomes exatos:

| Nome do secret | O que colocar |
|---|---|
| `ANDROID_RELEASE_KEYSTORE_BASE64` | O arquivo oficial `.jks` convertido para uma única sequência Base64. |
| `ANDROID_RELEASE_STORE_PASSWORD` | A senha que abre o arquivo `.jks`. |
| `ANDROID_RELEASE_KEY_PASSWORD` | A senha da chave/alias dentro do arquivo. Pode ser igual ou diferente da anterior. |
| `ANDROID_RELEASE_KEY_ALIAS` | O alias da chave; neste projeto é `kosmos-mari-release`. |

Use a chave que assinou o APK oficial já distribuído. Ela está guardada localmente em `D:\Kosmos\Aerodinâmica\Aplicativo de Aerodinâmica\K.O.R.V.O\android\signing\kosmos-mari-release.jks` (e o backup original em `D:\Kosmos\Aerodinâmica\Aplicativo de Aerodinâmica\KosmosPy\ASSINATURA-KOSMOS-MARI\kosmos-mari-release.jks`). Não envie esses arquivos ao repositório e não cole as senhas em conversas ou commits. Se esse JKS não for a mesma chave que assinou o APK instalado, não o use para publicar uma atualização por cima daquele APK.

### A. Converter o JKS para Base64 no seu Windows

Abra o PowerShell no seu computador e execute:

```powershell
$arquivoJks = "D:\Kosmos\Aerodinâmica\Aplicativo de Aerodinâmica\K.O.R.V.O\android\signing\kosmos-mari-release.jks"
$chaveBase64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($arquivoJks))
Set-Clipboard -Value $chaveBase64
Remove-Variable chaveBase64
```

O comando copia o texto Base64 para a área de transferência. Ele não imprime a senha nem altera o JKS. Mantenha esse texto apenas na área de transferência até cadastrar o secret. Após salvar o primeiro secret, limpe-a com:

```powershell
Set-Clipboard -Value ""
```

Se o PowerShell disser que o arquivo não existe, ajuste `$arquivoJks` para o caminho real do mesmo arquivo oficial; não crie uma chave nova para contornar esse erro.

### B. Cadastrar cada secret no GitHub

1. Entre em `https://github.com/matheuskodes/KORVO`.
2. No topo do repositório, clique **Settings**. Se a aba estiver dentro de um menu, abra o menu e escolha **Settings**.
3. Na barra à esquerda, em **Security**, abra **Secrets and variables → Actions**.
4. Na aba **Secrets**, clique **New repository secret**.
5. No campo **Name**, digite o nome exato de um dos quatro secrets da tabela.
6. No campo **Secret**, cole o valor correspondente e clique **Add secret**.
7. Repita para os quatro nomes. Para `ANDROID_RELEASE_KEYSTORE_BASE64`, cole o texto Base64 copiado; para as duas senhas, use os valores do arquivo de credenciais local; para o alias, digite `kosmos-mari-release`.

Depois de salvo, o GitHub não mostra novamente o valor do secret; isso é esperado. A página permite substituir ou remover o secret. O GitHub documenta esse caminho como **Settings → Secrets and variables → Actions → New repository secret** ([instruções oficiais](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)).

Se a aba **Actions** não aparecer, confira se GitHub Actions está habilitado no repositório. As credenciais só são usadas pelo workflow de APK durante uma publicação por tag; nunca imprima esses valores nos logs. Como o repositório será público, publique apenas alterações de workflows e código que você confia: o workflow precisa receber a chave durante a compilação assinada.

## Publicar uma nova versão do aplicativo (APK)

Use este procedimento apenas quando houver alteração no código ou no simulador. Na versão inicial do K.O.R.V.O., `android/app/build.gradle` está configurado com `versionName "2.0.0"` e `versionCode 13`. Para a release seguinte, por exemplo, use `versionName "2.0.1"` e `versionCode 14`. Sempre confira os números atuais no arquivo antes de publicar e aumente `versionCode` em cada APK instalável.

1. Altere `versionName` e aumente `versionCode` em `android/app/build.gradle`. O workflow sincroniza esses números para `public/app-version.json` durante a compilação.
2. Faça commit e push dessas alterações para `main`.
3. Você pode disparar a publicação de duas formas:
   - **Pelo próprio site do GitHub (mais fácil):** abra a aba **Actions**, clique em **Gerar e publicar APK K.O.R.V.O.** e clique em **Run workflow** na branch `main`.
   - **Ou por Tag no GitHub Desktop:** abra **History**, clique com o botão direito no commit da nova versão, escolha **Create Tag…**, digite `v2.0.0` (sempre `v` + `versionName`) e clique **Push origin**.
4. Acompanhe a execução em **Actions**. Quando terminar com sucesso, abra **Releases**: estará publicada a Release `K.O.R.V.O. 2.0.0` com o arquivo `KORVO-2.0.0-release.apk`.

O workflow confere se o número da tag corresponde ao `versionName`, usa o alias/senhas da assinatura, compila e anexa o APK à Release. Tags não devem ser reutilizadas para outro conteúdo. O aplicativo no telefone só oferecerá essa versão se ela for maior que a versão instalada; o Android ainda pedirá confirmação para instalar.

## Solução rápida de erros comuns

- **A validação diz que falta arquivo:** confira o nome e maiúsculas/minúsculas do arquivo e se o caminho no manifesto é relativo à pasta `foguetes/calliope/`.
- **A validação diz que há `PREENCHER`:** complete a descrição do manifesto e os valores copiados do Atlas.
- **Erro de componente/campo não suportado:** esse dado exige mudança no app e nova Release do APK; upload sozinho não adiciona suporte RocketPy.
- **O app não mostra o Calliope:** verifique se o commit foi enviado para `main`, se `catalogo.json` contém Calliope e se o celular está online ao atualizar o catálogo.
- **O download do app funciona, mas o voo não:** o validador verifica o formato e a existência dos arquivos, não a qualidade das curvas nem a consistência física do modelo. Revise unidades e parâmetros.
- **Workflow de APK diz que falta secret:** confira grafia dos quatro nomes e se salvou todos em **Settings → Secrets and variables → Actions**.
- **Workflow diz que tag e versão não batem:** `v2.0.0` exige `versionName "2.0.0"` no commit que recebeu a tag.
- **Assinatura rejeitada no Android:** confirme que foi usado o JKS oficial correto, o alias e as duas senhas corretas. Não crie outra chave; sem a chave original o APK normalmente não atualiza a instalação existente.

## Links de referência

- [Clonar o repositório no GitHub Desktop](https://docs.github.com/en/desktop/adding-and-cloning-repositories/cloning-a-repository-from-github-to-github-desktop)
- [Fazer commit e enviar mudanças pelo GitHub Desktop](https://docs.github.com/en/desktop/making-changes-in-a-branch/pushing-changes-to-github-from-github-desktop)
- [Criar secrets de repositório](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets)
- [Acompanhar execução e logs de um workflow](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-workflow-run-logs)
- [Criar uma tag no GitHub Desktop](https://docs.github.com/en/enterprise-server%403.20/desktop/managing-commits/managing-tags-in-github-desktop)
