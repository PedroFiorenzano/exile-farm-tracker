# Exile Farm Tracker v1.0 — projeto fonte
Aplicativo independente, não afiliado à GGG. Interface inspirada no conceito aprovado, em português. Sem login. Não lê memória, inventário ou arquivos do jogo.

## Windows 10/11 — compilar
1. Instale Node.js LTS: https://nodejs.org/ .
2. Instale Rust via https://rustup.rs/ (toolchain MSVC).
3. Instale Visual Studio Build Tools 2022 com **Desenvolvimento para desktop com C++** e Windows SDK: https://visualstudio.microsoft.com/visual-cpp-build-tools/ . Instale WebView2 Runtime se necessário: https://developer.microsoft.com/microsoft-edge/webview2/ . Veja https://v2.tauri.app/start/prerequisites/ .
4. Extraia o ZIP em uma pasta gravável. Abra PowerShell nessa pasta, onde está package.json.
5. Execute `npm install`, depois `npm test`, depois `npm run dev` para testar o aplicativo. Para gerar instalador execute `npm run build`.
6. O instalador NSIS deverá aparecer em `src-tauri/target/release/bundle/nsis/`. A primeira compilação pode demorar. O instalador não é assinado; o Windows pode mostrar aviso. Não desative proteções do sistema.

## Uso
Em Estratégias, crie Ritual + Abismo, marque as mecânicas, escolha 10 mapas e informe os custos recorrentes. Cada linha de custo usa nome;quantidade;preço unitário em Divine;mapas por uso. Exemplo `Tablet de Ritual;1;2;10` resulta em 0,2 Divine por mapa. Inicie uma sessão. Cronometre, pause durante intervalos, adicione currencies com quantidade e finalize. Preços ficam congelados em cada registro. Para mudar configuração sem misturar resultados, duplique a estratégia. O ranking usa lucro total / tempo total, não a média simples das taxas. O indicador conservador subtrai uma unidade do drop mais caro. Dez mapas são uma amostra pequena.

## Mercado
Em Configurações, informe contato (email ou URL) para identificar o cliente conforme as diretrizes do PoE.ninja. Em Mercado, consulte ligas, selecione a liga em Configurações e atualize as categorias desejadas. A API pública documentada é https://poe.ninja/docs/api . Cache de uma hora por liga/categoria; consultas sob demanda, sem polling. O cliente Rust consulta somente o host poe.ninja. Preços são estimativas. Caso falhe, use preços manuais; sem cotação não há preço inventado. Divine vale 1. O formato foi testado com fixtures sintéticas; a consulta real não foi executada com sucesso neste ambiente (DNS indisponível). Não há garantia de estabilidade da API.

## Dados
Armazenamento local do WebView (localStorage), não SQLite. Exporte JSON em Configurações para backup e transferência manual. Histórico exportável em CSV. Não há sincronização em nuvem. Se deixar o cronômetro rodando ao fechar, o tempo decorrido continuará contando; pause antes de sair. Não há aplicativo mobile nativo nesta versão, apenas layout responsivo. Não há overlay, avaliação de equipamentos raros, atalhos globais ou vinculação GGG.

## Testes e limitações
`npm test`: cinco testes unitários de cálculo e conversão. `node --check ui/app.js` e `node --check ui/core.js`: sintaxe. O teste de navegador em tests/browser.py foi preparado mas bloqueado pela política do Chromium do ambiente. Rust/Cargo não estavam disponíveis; instalador e integração Tauri não compilados nem testados. Portanto este é um projeto fonte funcional em desenvolvimento, não uma distribuição Windows validada. A imagem em referencia.png é o conceito, não uma captura do programa. A interface reproduz a estrutura e paleta, não é pixel a pixel.
