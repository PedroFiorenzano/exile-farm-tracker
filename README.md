# Exile Farm Tracker (EFT)

Aplicativo desktop em português brasileiro para registrar farms no Path of Exile 2 e comparar estratégias pelo lucro líquido por hora. Os registros ficam no computador do jogador. O EFT funciona sem login e sem ler memória, inventário ou arquivos do jogo.

**Projeto independente, sem afiliação oficial com a Grinding Gear Games ou com o PoE.ninja.** Path of Exile 2 é desenvolvido pela Grinding Gear Games. O [PoE.ninja](https://poe.ninja/docs/api) fornece as ligas, cotações de mercado e referências aos ícones dos itens.

## Versão 1.2.5

Homologada manualmente pelo proprietário com uma ressalva. **A pesquisa por nomes em português pode falhar.** Use o nome em inglês até a correção, adiada para uma etapa futura.

- Dashboard com resultados, lucro líquido por hora e ranking de estratégias.
- Sessões de 5 ou 10 mapas com quantidade personalizável, cronômetro e atalhos globais.
- Registro de investimentos, drops, mortes e observações por mapa.
- Mercado de consulta com cache e histórico de preços separados por liga.
- Backup e recuperação por JSON e exportação de mapas em CSV.

O [roadmap](ROADMAP.md) descreve as próximas etapas, incluindo armazenamento em SQLite e captura textual por iniciativa do jogador. Consulte também o [histórico de alterações](CHANGELOG.md). Para propor mudanças, consulte o [guia de contribuição](CONTRIBUTING.md).

## Requisitos e compilação

Para executar, use Windows 10 ou 11 x64 com [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). A conexão é necessária para obter dados novos do mercado e verificar versões publicadas.

Para compilar, instale [Node.js LTS](https://nodejs.org/), [Rust estável MSVC](https://rustup.rs/) e [Visual Studio Build Tools 2022](https://visualstudio.microsoft.com/visual-cpp-build-tools/) com Desenvolvimento para desktop com C++ e Windows SDK. Veja os [pré-requisitos do Tauri 2](https://v2.tauri.app/start/prerequisites/).

No PowerShell, a partir da raiz do [repositório oficial](https://github.com/PedroFiorenzano/exile-farm-tracker), execute os comandos abaixo.

```powershell
npm.cmd ci
npm.cmd test
cargo test --locked --manifest-path src-tauri/Cargo.toml
npm.cmd run build
```

Use `npm.cmd run dev` para desenvolvimento. O executável fica em `src-tauri/target/release/` e o instalador NSIS em `src-tauri/target/release/bundle/nsis/`. O build local não assina o instalador.

## Uso
Escolha uma liga em Configurações e salve. Em Estratégias, crie Ritual + Abismo, marque as mecânicas, escolha 5, 10 (padrão) ou uma quantidade personalizada de mapas e informe os custos recorrentes. Cada linha de custo usa nome;quantidade;preço unitário em Divine;mapas por uso. Exemplo `Tablet de Ritual;1;2;10` resulta em 0,2 Divine por mapa. Inicie uma sessão. Cronometre, pause durante intervalos, adicione currencies com quantidade e finalize. Preços ficam congelados em cada registro. Para mudar configuração sem misturar resultados, duplique a estratégia. O ranking usa lucro total / tempo total, não a média simples das taxas. O indicador conservador subtrai uma unidade do drop mais caro. Dez mapas são uma amostra pequena.

## Cronômetro, mapas e atalhos

Ctrl+F9 inicia, pausa ou retoma o mapa ativo. Ctrl+F10 zera somente o tempo e respeita a confirmação do EFT. Uma confirmação pendente fica na janela do tracker. Em Configurações clique em cada combinação, pressione o novo atalho e salve. Desmarque a ação para desativá-la. Use F1 a F24 ou combine Ctrl, Alt ou Shift com uma letra, número ou tecla de função. Se o Windows recusar, escolha outra combinação.

O tempo é medido em milissegundos. Backups em segundos continuam válidos. Selecione um número concluído para consultar ou editar o mapa e salve explicitamente. O relógio acima pertence ao mapa ativo. Os rascunhos de edição e campos de busca ficam em memória durante a navegação. Antes de fechar o aplicativo, confirme os lançamentos e salve as edições desejadas.

Prefira a busca em inglês. Use as setas e Enter, digite a quantidade e pressione Enter. Para um material sem cotação, preencha o preço. A quantidade de uma linha pode ser alterada diretamente. As imagens são carregadas do domínio de ativos do PoE.ninja quando indicadas na resposta.

## Ligas e mercado

Use o seletor no cabeçalho para aplicar a liga imediatamente ou escolha em Configurações e clique em Salvar. Para novos farms aparecem apenas a temporada Softcore atual e Standard quando listadas pela API. A mudança de liga pede confirmação se houver uma sessão ativa. Para retomá-la, volte à liga e abra a sessão em Estratégias. A primeira opção da [API de ligas](https://poe.ninja/poe2/api/economy/leagues) é destacada como temporária atual. O aplicativo guarda o id oficial e nunca escolhe uma liga por conta própria. A seleção da versão anterior continua válida se ainda constar na lista.

A consulta independe de OAuth. O aplicativo verifica o cache ao iniciar e a cada minuto. Revalida com ETag quando disponível após no mínimo uma hora, respeitando max-age maior. Em falhas, aguarda ao menos dez minutos e respeita Retry-After. Consultar ligas também respeita esses prazos. Uma falha mantém a última lista válida com aviso. Na primeira execução sem lista válida, aguarde a conexão antes de iniciar um farm.

Uma liga ausente na nova lista deixa de estar disponível para novas sessões. Escolha outra em Configurações. Salvar uma troca pausa a sessão anterior e preserva a liga, os preços e o histórico originais. Em Histórico, selecione inclusive ligas encerradas. A busca considera estratégia, personagem e data UTC de cada mapa em AAAA-MM-DD ou DD/MM/AAAA. Exportar CSV usa a liga e o filtro visíveis.

O Dashboard resume resultados. Em Farm ativo, digite o nome do material, selecione a sugestão e informe a quantidade para ver o valor estimado. O preço manual do registro tem prioridade sobre o catálogo. Em Configurações, a opção de pedir confirmação antes de zerar vem ativada. Zerar preserva os demais dados do mapa.

Ao iniciar com liga válida ou trocar de liga, o aplicativo carrega Currency primeiro e depois as outras 14 categorias de Exchange em sequência. O catálogo é preenchido progressivamente. Não são consultados equipamentos. Em Mercado, Atualizar cotações consulta as categorias pendentes ou vencidas. Consultar ligas atualiza apenas as opções de liga.

O cache de preços é independente por liga e categoria. Uma resposta válida dura pelo menos uma hora e pode ser revalidada por ETag. Respostas vazias não renovam o preço. O EFT mantém a cotação anterior identificada ou permite informar o preço manualmente. Um intervalo após falhas ou ausência de preços limita novas consultas. Os preços de mapas finalizados não são recalculados pelas atualizações. A cada minuto o aplicativo verifica localmente quais categorias precisam de revalidação. A verificação não força novas consultas. Os mesmos limites valem para a atualização manual e o retorno da conexão.

### Mercado inteligente

O cabeçalho mostra o estado do mercado. A hora mais recente em Mercado indica a última validação de uma categoria. Categorias sem preços ou com falhas podem deixar o catálogo parcialmente disponível. Se a rede ficar offline, os preços anteriores identificados continuam acessíveis.

Pesquise por nome, filtre pelas categorias disponíveis e ordene por nome ou preço. Os valores em Exalted e Chaos são equivalências do preço em Divine divididas pelo valor unitário da referência na mesma liga. Sem uma referência positiva, aparece Sem cotação. A precisão é ajustada somente na exibição.

Mercado é somente consulta. Preços manuais antigos permanecem no armazenamento e não substituem as cotações do catálogo. Informe valores individuais em Farm ativo. Valores monetários usam duas casas decimais e positivos abaixo de um centésimo aparecem como “< 0,01”. O rateio segue os mapas por uso de cada investimento, independentemente da duração da sessão.

Cada novo lançamento guarda o preço, a origem e, quando conhecida, a data da cotação. Uma revalidação HTTP 304 mantém a data original da resposta. A alteração de quantidade ou observações preserva a origem. Trocar explicitamente o preço ou nome de um registro concluído identifica a cotação como edição manual. Dados antigos sem origem ou data continuam válidos, identificados como desconhecidos.

### Configuração do responsável pelo EFT

O contato do User-Agent é configurado em EFT_PUBLIC_CONTACT na compilação. Para testar com um contato público autorizado, defina essa variável no terminal que executará a compilação. Por exemplo, no PowerShell, use `$env:EFT_PUBLIC_CONTACT = Read-Host "URL HTTPS ou e-mail público autorizado do projeto"` e depois `npm.cmd run build`. Para o modo de desenvolvimento execute `npm.cmd run dev` no mesmo terminal. O contato não é segredo e integra o User-Agent da versão gerada. Mudá-lo exige recompilar.

Sem contato válido, o executável sinaliza a pendência em Configurações e identifica apenas o aplicativo, versão e plataforma. Nunca usa o antigo campo de contato do perfil. Esta compilação local não está autorizada para distribuição pública. Antes de publicar, cadastrar contato oficial e avaliar o proxy com cache recomendado nas [diretrizes do PoE.ninja](https://poe.ninja/docs/api).

## Backup e recuperação

O WebView armazena os dados do perfil em localStorage (eft-v1). Exporte o JSON em Configurações com frequência e guarde fora do perfil. Cópias antigas e exportações brutas de recuperação podem conter dados pessoais da versão anterior. Limpar dados do WebView pode apagar também a cópia anterior. Não há sincronização em nuvem. Pause o cronômetro antes de fechar se não quiser contar o intervalo.

Há uma cópia local anterior, renovada antes de importar, salvar estratégia, concluir, editar ou excluir mapa quando já há dados gravados. Exporte a versão atual antes de restaurar. Importações aceitam JSON de backup ou estratégia até 10 MiB. A lista de ligas do backup não substitui o cache da API. Se uma gravação falhar, a alteração é cancelada. Libere espaço ou reabra se outra janela tiver alterado os dados.

Se os dados estiverem ilegíveis, use Exportar original na tela de recuperação. Restaure a cópia anterior ou importe um backup válido. Ao recuperar dados corrompidos, o original é preservado em uma chave separada. Se o armazenamento estiver inacessível, resolva o acesso antes de tentar recuperar.

## Testes

- npm test executa testes unitários e de regressão.
- npm run test:ui usa Playwright com Microsoft Edge no Windows em um perfil temporário, com a ponte Tauri simulada. Nos demais sistemas instale Chromium pelo Playwright.
- Na pasta src-tauri, cargo test --locked live_leagues -- --ignored --nocapture executa a consulta real opcional de ligas. Requer internet.
- npm run test:native executa a versão release já compilada em dois processos com perfil WebView2 exclusivo de teste. Requer Windows, WebView2 e internet. Consulta as duas ligas e 15 categorias reais por liga. Evite repetir em sequência. A falha de rede é induzida no WebView. O teste de atalhos abre uma janela de teste e verifica o foco antes de enviar as combinações a essa janela. Não interaja com o teclado durante o teste.
- npm run build compila e gera o instalador NSIS. Consulte TESTES.txt para a cobertura verificada.

A referência visual é referencia.png. As versões seguintes estão em ROADMAP.md.

## Distribuição e atualização

Em Configurações, verifique a versão e as notas. A instalação requer confirmação, pausa o cronômetro e salva uma cópia local exportável. Faça também um backup JSON externo antes de trocar o instalador. A primeira versão oficial com chave pública exigirá instalação manual. A distribuição de instaladores ainda está pendente. Consulte o [procedimento de assinatura e publicação](docs/ATUALIZACOES.md).

## Licença e direitos de terceiros

O código próprio do Exile Farm Tracker é software livre sob a [GNU General Public License, versão 3](LICENSE), exclusivamente nessa versão (SPDX `GPL-3.0-only`). Você pode usar, estudar, modificar e redistribuir o código conforme os termos da licença. O programa é fornecido sem garantia, nos limites da lei aplicável.

Ao redistribuir o programa, preserve os avisos e a licença. Se distribuir binários, forneça o código-fonte correspondente conforme a seção 6 da GPLv3.

A licença do código não concede direitos adicionais sobre marcas, nomes comerciais, imagens, ícones, ilustrações ou dados de terceiros. Os direitos sobre Path of Exile 2, os recursos do jogo e o conteúdo disponibilizado pelo PoE.ninja permanecem com os respectivos titulares. A consulta a uma API não autoriza por si só a redistribuição de seus dados ou ativos.

As dependências mantêm suas licenças próprias. Consulte a [análise de dependências e orientações de distribuição](docs/LICENCAS.md).
