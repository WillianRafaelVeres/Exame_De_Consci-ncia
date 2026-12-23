# Regressão local do Brisa no Expo

Execute na raiz da cópia isolada do Brisa. Use o Expo que já está instalado no projeto, Node 24, Chrome e o `playwright-core` já disponível no ambiente de teste. A regressão cria um perfil temporário, prepara apenas valores fictícios e testa uma janela de 320 × 640 em `America/Sao_Paulo`. O Chrome usa um proxy local sem saída para impedir acessos a destinos externos.

## Prévia Web

Em um terminal PowerShell, mantenha o Metro local aberto.

```powershell
$env:EXPO_OFFLINE = '1'
$env:EXPO_NO_TELEMETRY = '1'
$env:CI = '1'
node node_modules/expo/bin/cli start --localhost --port 8208 --max-workers 1
```

Em outro terminal, aponte para o Chrome e para o diretório já existente do `playwright-core`. Se o pacote estiver resolvível pelo Node, a variável `BRISA_PLAYWRIGHT` pode ficar vazia.

```powershell
$env:BRISA_CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
$env:BRISA_PLAYWRIGHT = 'C:/caminho/para/node_modules/playwright-core'
node tools/expo/web-regression.mjs
node tools/expo/private-exam-flow.mjs
node tools/expo/layout-regression.mjs
node tools/expo/rosary-regression.mjs
```

O roteiro abre `/breviario` no Metro e passa pela configuração inicial para chegar ao Início. Essa entrada recebe os cabeçalhos que habilitam o SQLite Web. A rota raiz do Metro pode entregar o HTML fora do middleware que aplica esses cabeçalhos. `BRISA_WEB_ORIGIN` aceita outra porta local e `BRISA_WEB_ENTRY` aceita outro caminho no mesmo servidor. O teste interrompe a execução se o documento de entrada não estiver isolado.

O percurso inclui Ajustes com tamanho Extra, alternância dos calendários, Completas e retorno ao Confiteor na data escolhida, leitura para a confissão, as referências, o texto parcial e os limites da cobertura da Liturgia, seleção de idioma na Biblioteca e sessões de 5, 15 e 20 mistérios. Depois de carregar os arquivos locais, o teste desliga a rede do navegador e simula a perda e retomada de visibilidade. As verificações offline passam pelo Início, Ofício, Liturgia, Biblioteca e Rosário em PNG. A execução termina com a auditoria dos valores fictícios e dos destinos de rede observados.

O roteiro de layout confere 320 e 360 px em quatro alturas e temas, com fonte comum e Extra, e pode gravar capturas em `BRISA_LAYOUT_SCREENSHOTS`. O zoom adicional do navegador simula menos espaço útil. Insets, gestos e tamanhos de fonte do sistema Android são avaliados em aparelho.

O segundo roteiro testa o Exame e a Confissão protegidos com armazenamento em memória, injetado somente na aba descartável. A prévia normal continua sem armazenamento privado.

O roteiro do Terço confere o menu, a tela única de intenções e as vinte cenas em 320, 360 e 412 px. Verifica se os nomes dos grupos ficam inteiros, se um só toque em Salvar grava todos os grupos alterados e se cada cena preenche uma única moldura. As intenções usam um armazenamento fictício, injetado somente na aba descartável.

## TypeScript e verificações locais

```powershell
node node_modules/typescript/lib/tsc.js --noEmit
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tools/vault/vault.test.mjs tools/vault/exam-journal.test.mjs tools/liturgy/catalog.test.mjs tools/liturgy/package.test.mjs tools/prayers/library.test.mjs tools/breviario/app/current-calendar.test.mjs
node tools/breviario/app/testar_repositorio.mjs --amostra 80
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tools/breviario/app/check-current-calendar.mjs
```

A base do calendário brasileiro de 2027 é gerada por `tools/liturgy/adapt-antigravity-2027.mjs`, com a pasta dos três arquivos da entrega Antigravity. O lote complementar entra com `tools/liturgy/integrate-cnbb-2027.mjs LOTE CAPTURAS BASE_ANTIGRAVITY`, a partir dos pacotes existentes. Esse comando valida o resultado e lista as divergências. O Ofício de 1962 continua no seu banco próprio.

Depois da importação de Figueiredo, use `tools/liturgy/reuse-reviewed-figueiredo.mjs DE A FARINHA_EPUB` para conferir reaproveitamentos no intervalo. O comando reaproveita somente leituras já integradas, com a mesma referência e versículos conferidos novamente no EPUB. Nos dois comandos do lote novo, `--write` grava o resultado validado.

## Exportação do Expo para Android

Use um novo diretório para guardar o artefato.

```powershell
$env:EXPO_OFFLINE = '1'
$env:EXPO_NO_TELEMETRY = '1'
$env:CI = '1'
$brisaExportacao = Join-Path ([System.IO.Path]::GetTempPath()) ('brisa-regressao-' + [Guid]::NewGuid().ToString('N'))
node node_modules/expo/bin/cli export --platform android --output-dir $brisaExportacao --max-workers 1
if ($LASTEXITCODE -ne 0) { throw 'Falha na exportação Expo' }
node tools/expo/check-android-export.mjs $brisaExportacao
```

O verificador cruza os hashes dos arquivos locais com o manifesto da exportação e procura as 61 versões das orações no bytecode Hermes de distribuição. Confere os vinte WebP, os vinte PNG correspondentes, a cena de abertura, o banco do Ofício e a fonte Almendra. O WebP de cada mistério deve conter uma animação de quatro segundos e uma reprodução. O comando também informa o nome, o tamanho e o SHA-256 do bundle.

A instalação, a primeira abertura em modo avião, a reprodução em aparelho e os controles do Cofre real ficam na homologação Android. A cobertura da Liturgia e a revisão das citações dependem dos acervos aprovados.

## Homologação física do candidato Android

Use aparelho Android de teste autorizado e registros inteiramente fictícios. Faça instalação limpa e, em outro perfil descartável, atualização sobre o APK 2.0.0 (código 3) com o aplicativo e a assinatura existentes.

- [ ] Validar ícone no launcher, splash e transição. Conferir Início, Ajustes, Exame, Confissão, Breviário, Liturgia, Orações e Terço com fonte do sistema ampliada, tela pequena e botão Voltar.
- [ ] Primeira abertura em modo avião. Ler uma oração longa, consultar a Liturgia coberta e o Ofício, percorrer 20 cenas, confirmar imagem inteira na Ascensão e conferir versão estática com movimento reduzido.
- [ ] Cofre em Android 11+ com bloqueio seguro. Testar credencial de tela, biometria forte onde houver, cancelamento, credencial incorreta, suspensão e bloqueio a partir do seletor de apps. Aparelho incompatível deve exibir a condição e manter registros inacessíveis.
- [ ] Exame sem desbloqueio (2.0.3). Marcar pecados e escrever notas sem abrir o Cofre, bloquear a tela no meio, encerrar o app no meio e conferir que nada pede senha. Depois abrir Anotações para a confissão com um único desbloqueio e conferir as anotações antigas e as novas. Permanecer lendo por mais de cinco minutos.
- [ ] Atualização sobre a 2.0.2 com dados fictícios. Fazer um exame antes de qualquer desbloqueio (primeira criação da chave de depósito), desbloquear (primeira leitura dos depósitos), conferir Estilo de vida e, em Terço → Intenções, usar "Trazer intenções antigas".
- [ ] Intenções do Terço sem desbloqueio. Criar, editar e recuperar intenções fictícias, com o teclado aberto no quinto campo. Verificar que os registros não entram em armazenamento comum nem em backup.
- [ ] Registrar confissão com a confirmação explícita. Uma sessão aberta há poucos minutos pode ser aproveitada; uma sessão antiga pede a senha de novo. Conferir que as anotações do ciclo não reaparecem ao voltar, reiniciar ou repetir a operação, que as intenções do Terço continuam lá e que um exame feito em seguida aparece no ciclo novo. Verificar no dispositivo a revogação da chave e a limpeza de artefatos do ciclo.
