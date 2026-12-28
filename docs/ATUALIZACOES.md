# Atualizações Windows x64

## Limites da compilação local

O repositório oficial é [PedroFiorenzano/exile-farm-tracker](https://github.com/PedroFiorenzano/exile-farm-tracker). O Rust usa src-tauri/github-repository.txt na compilação e rejeita uma variável de repositório divergente. O manifesto esperado em https://github.com/PedroFiorenzano/exile-farm-tracker/releases/latest/download/latest.json só ficará disponível após a publicação de uma release estável com esse anexo. O canal ainda aguarda chave pública e autorização de distribuição. A versão local continua utilizável offline. Para ativar o canal, compile novamente com as variáveis públicas abaixo e instale manualmente a primeira distribuição oficial. Preserve o identificador Tauri, a origem do WebView2 e o perfil. Exporte JSON antes de instalar.

## Primeira publicação pelo proprietário

1. O envio de código e a publicação de uma release exigem autorizações separadas. Confirme a conta GitHub e o destino origin antes do primeiro envio de main. Proteja a branch padrão e o ambiente GitHub Actions `eft-release` com revisão humana e restrição à branch padrão.
2. Confira o contato oficial [exilefarmtracker@proton.me](mailto:exilefarmtracker@proton.me) na variável pública do ambiente de release. O valor de .cargo/config.toml é o padrão de desenvolvimento e não substitui o cadastro no GitHub. O workflow exige o valor explícito. Nunca utilize dados de login, recuperação ou contatos de jogadores. Antes da distribuição, resolva os itens da [auditoria de integração e licenças](AUDITORIA-POE-NINJA.md).
3. Em máquina confiável, após `npm.cmd ci`, crie uma chave exclusiva, uma única vez, em diretório protegido fora do repositório. Confira antes que o destino está livre.

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.tauri"
.\node_modules\.bin\tauri.cmd signer generate -w "$env:USERPROFILE\.tauri\eft.key"
```

Use senha forte interativa. Restrinja o acesso à chave privada e guarde cópias criptografadas offline, com senha em cofre separado. Não inclua os segredos em arquivos do projeto, logs ou argumentos. Perda da chave exige reinstalação manual de uma compilação confiável. Planeje rotação por uma versão de transição assinada com a chave anterior enquanto ela for confiável.

4. No GitHub, abra Settings → Environments → eft-release. Crie o ambiente, caso necessário. Cadastre no ambiente as variáveis públicas de compilação `EFT_GITHUB_REPOSITORY` (valor exato `PedroFiorenzano/exile-farm-tracker`), `EFT_PUBLIC_CONTACT` (valor exato `exilefarmtracker@proton.me`) e `EFT_UPDATER_PUBLIC_KEY` (conteúdo completo do .pub gerado, sem nova codificação). Cadastre os segredos `TAURI_SIGNING_PRIVATE_KEY` (conteúdo da chave privada protegida) e `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (senha). Somente o passo de assinatura recebe esses segredos.
5. Revise o workflow e execute “Preparar release EFT” na branch padrão com a tag nova `v1.2.5`. Confirme o SHA antes de aprovar. O envio de código não executa o workflow. A tarefa testa, compila, copia o NSIS para release-output, assina com `tauri signer sign --app-version`, verifica assinatura, contato e versão em Rust e escreve o manifesto. A geração automática de artefatos no build está desligada para separar compilação e assinatura. O workflow cria somente um rascunho. Confira o resultado de cada etapa e os três anexos.
6. Baixe e valide o instalador do rascunho em ambiente isolado. Verifique também notas, versão, URL do pacote, assinatura e hash. Somente com autorização publique como release estável mais recente, sem marcar pré-release. Confira se `releases/latest/download/latest.json` resolve publicamente no repositório oficial. O rascunho não abastece esse endpoint.

## Contrato e validação

O [atualizador Tauri 2](https://v2.tauri.app/plugin/updater/) usa o instalador NSIS `EFT_1.2.5_x64-setup.exe`, o arquivo .exe.sig e a assinatura incluída no latest.json para windows-x86_64. Authenticode identifica o editor no Windows e exige certificado próprio. Se adotado, assine o executável antes do empacotamento e o instalador antes da assinatura Tauri. Qualquer alteração posterior invalida essa assinatura.

O Rust fixa a origem HTTPS do manifesto e pacote no repositório configurado, limita redirecionamentos aos destinos de entrega permitidos do GitHub e recusa instalação de versões iguais, anteriores ou de pré-lançamento. As notas aparecem como texto. Após confirmação, o EFT pausa o mapa, salva eft-v1, verifica uma cópia eft-v1-before-update e grava eft-update-target para comparar no próximo início. Em caso de erro, confira o cronômetro e retome manualmente. O backup local compartilha o armazenamento do perfil e pode ser sobrescrito na próxima tentativa. Exporte também uma cópia externa.

Para validar o ciclo completo, use duas versões estáveis assinadas com a mesma chave e configuração oficial. Em perfil descartável, registre uma sessão concluída e outra ativa, preços, preferências e atalhos. Verifique a versão mais recente, cancele e confira o cronômetro. Teste a interrupção de rede e um pacote alterado em ensaio isolado, sem publicar arquivos adulterados. Confirme a atualização válida e confira progresso, reinício, versão, dados, backup e ausência de nova oferta para a mesma versão. Registre os resultados antes de declarar o ciclo validado.
