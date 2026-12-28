# Exile Farm Tracker v1.0.1 — projeto fonte
Aplicativo independente, não afiliado à GGG. Interface inspirada no conceito aprovado, em português. Sem login. Não lê memória, inventário ou arquivos do jogo.

## Windows 10/11 — compilar
1. Instale Node.js LTS: https://nodejs.org/ .
2. Instale Rust via https://rustup.rs/ (toolchain MSVC).
3. Instale Visual Studio Build Tools 2022 com **Desenvolvimento para desktop com C++** e Windows SDK: https://visualstudio.microsoft.com/visual-cpp-build-tools/ . Instale WebView2 Runtime se necessário: https://developer.microsoft.com/microsoft-edge/webview2/ . Veja https://v2.tauri.app/start/prerequisites/ .
4. Extraia o ZIP em uma pasta gravável. Abra PowerShell nessa pasta, onde está package.json.
5. Execute `npm ci`, depois `npm test`, depois `npm run dev` para testar o aplicativo. Para gerar instalador execute `npm run build`.
6. O instalador NSIS deverá aparecer em `src-tauri/target/release/bundle/nsis/`. A primeira compilação pode demorar. O instalador não é assinado; o Windows pode mostrar aviso. Não desative proteções do sistema.

## Uso
Escolha uma liga em Configurações e salve. Em Estratégias, crie Ritual + Abismo, marque as mecânicas, escolha 10 mapas e informe os custos recorrentes. Cada linha de custo usa nome;quantidade;preço unitário em Divine;mapas por uso. Exemplo `Tablet de Ritual;1;2;10` resulta em 0,2 Divine por mapa. Inicie uma sessão. Cronometre, pause durante intervalos, adicione currencies com quantidade e finalize. Preços ficam congelados em cada registro. Para mudar configuração sem misturar resultados, duplique a estratégia. O ranking usa lucro total / tempo total, não a média simples das taxas. O indicador conservador subtrai uma unidade do drop mais caro. Dez mapas são uma amostra pequena.

## Ligas e mercado

No EFT para Windows, abra Configurações, selecione a liga e salve. A primeira opção da [API de ligas](https://poe.ninja/poe2/api/economy/leagues) é destacada como temporária atual. O aplicativo guarda o id oficial e nunca escolhe uma liga por conta própria. A seleção da versão anterior continua válida se ainda constar na lista.

A consulta independe de OAuth. O aplicativo verifica o cache ao iniciar e a cada minuto. Revalida com ETag quando disponível após no mínimo uma hora, respeitando max-age maior. Em falhas, aguarda ao menos dez minutos e respeita Retry-After. Consultar ligas também respeita esses prazos. Uma falha mantém a última lista válida com aviso. Na primeira execução sem lista válida, aguarde a conexão antes de iniciar um farm.

Uma liga ausente na nova lista deixa de estar disponível para novas sessões. Escolha outra em Configurações. Salvar uma troca pausa a sessão anterior e preserva a liga, os preços e o histórico originais. Em Histórico, selecione inclusive ligas encerradas. A busca considera estratégia, personagem e data UTC de cada mapa em AAAA-MM-DD ou DD/MM/AAAA. Exportar CSV usa a liga e o filtro visíveis.

Informe um contato público (URL ou e-mail) para o User-Agent em Configurações. Ele é enviado ao PoE.ninja nas consultas quando preenchido e é necessário para consultar preços. Em Mercado, atualize manualmente cada categoria desejada. Os preços são estimativas, com cache independente por liga e categoria. Os preços manuais prevalecem com o mesmo nome. Divine Orb vale 1. Cotações antigas continuam disponíveis até nova atualização. Veja a [documentação econômica](https://poe.ninja/docs/api). Antes de distribuir em escala, avaliar o proxy recomendado pelo serviço e configurar contato de manutenção.

## Backup e recuperação

O WebView armazena os dados do perfil em localStorage (eft-v1). Exporte o JSON em Configurações com frequência e guarde fora do perfil. Inclui o contato cadastrado. Limpar dados do WebView pode apagar também a cópia anterior. Não há sincronização em nuvem. Pause o cronômetro antes de fechar se não quiser contar o intervalo.

Há uma cópia local anterior, renovada antes de importar, salvar estratégia, concluir, editar ou excluir mapa quando já há dados gravados. Exporte a versão atual antes de restaurar. Importações aceitam JSON de backup ou estratégia até 10 MiB. A lista de ligas do backup não substitui o cache da API. Se uma gravação falhar, a alteração é cancelada. Libere espaço ou reabra se outra janela tiver alterado os dados.

Se os dados estiverem ilegíveis, use Exportar original na tela de recuperação. Restaure a cópia anterior ou importe um backup válido. Ao recuperar dados corrompidos, o original é preservado em uma chave separada. Se o armazenamento estiver inacessível, resolva o acesso antes de tentar recuperar.

Para restaurar a cópia externa da versão 1.0.0 no mesmo usuário Windows, feche o EFT, faça uma cópia da pasta atual e substitua a pasta inteira Local Storage em %LOCALAPPDATA%\com.exilefarm.tracker\EBWebView\Default pela cópia correspondente em %LOCALAPPDATA%\EFT-Backups. Evite misturar arquivos de duas bases LevelDB.

## Testes

- npm test executa testes unitários e de regressão.
- npm run test:ui usa Playwright com Microsoft Edge no Windows em um perfil temporário, com a ponte Tauri simulada. Nos demais sistemas instale Chromium pelo Playwright.
- Na pasta src-tauri, cargo test --locked -- --ignored --nocapture executa a consulta real opcional de ligas. Requer internet.
- npm run build compila e gera o instalador NSIS. Consulte TESTES.txt para a cobertura verificada.

A referência visual é referencia.png. As versões seguintes estão em ROADMAP.md.
