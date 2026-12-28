# Exile Farm Tracker (EFT)

Aplicativo desktop local para registro e comparação de farms no Path of Exile 2. A interface fica em ui/, os comandos nativos em src-tauri/src/ e os testes em tests/. Consulte ROADMAP.md e atualize CHANGELOG.md a cada versão.

## Regras permanentes

- Não reconstruir o projeto do zero.
- Manter Tauri 2, Rust, HTML, CSS e JavaScript.
- Preservar a identidade visual existente e utilizar referencia.png como referência.
- Manter a interface em português brasileiro.
- Priorizar simplicidade, desempenho, confiabilidade e facilidade de uso.
- Não remover funcionalidades existentes sem autorização.
- Não implementar leitura de memória, interceptação de pacotes ou automação de ações dentro do jogo.
- O aplicativo registra manualmente currencies, fragmentos e materiais comercializáveis. Não implementar avaliação automática de equipamentos.
- Preservar os dados históricos e as cotações utilizadas nos mapas finalizados.
- Não armazenar senhas ou credenciais sensíveis em texto simples.
- Executar testes após cada implementação.
- Não avançar automaticamente para a próxima versão.

#### Ligas dinâmicas do Path of Exile 2

- Usar exclusivamente a lista dinâmica de https://poe.ninja/poe2/api/economy/leagues para novos farms, sem listas fixas e sem depender de OAuth da GGG.
- Consultar ao iniciar e periodicamente, respeitando validade do cache, limites da API e intervalos de novas tentativas.
- Usar o identificador oficial id e destacar a primeira liga como temporária atual, conforme https://poe.ninja/docs/api.
- Quando a API deixar de listar uma liga, removê-la da seleção de novos farms. Se era a selecionada, solicitar outra ao usuário.
- Preservar integralmente o histórico, os preços registrados e a liga original das sessões. Nunca alterar automaticamente a liga de uma sessão.
- Isolar históricos e cotações por liga. Nunca usar Standard como substituição silenciosa.
- Em caso de indisponibilidade ou resposta inválida, manter a última lista válida e informar o usuário.

## Mercado, conta e interface

- Para novos farms, oferecer somente a liga temporária Softcore retornada em primeiro lugar e Standard se presente na API. Nunca fixar o nome da temporada. As demais modalidades continuam no histórico.
- O cabeçalho representa a liga aplicada. Identificar edições pendentes em Configurações e pedir confirmação para pausar e preservar uma sessão ao trocar de liga.
- Carregar automaticamente as categorias econômicas de Exchange ao iniciar e ao alternar a liga. Priorizar Currency. Respeitar ETag, max-age, Retry-After e limites de acesso. Não tratar uma resposta vazia, inválida ou com apenas a referência Divine como preço atualizado. Não inventar valores. Manter preço manual por lançamento e diagnóstico técnico interno.
- Não pedir nem enviar contatos pessoais dos jogadores. O User-Agent deve identificar o EFT e a versão. Usar exclusivamente EFT_PUBLIC_CONTACT na compilação Rust para o contato público oficial. Sem endereço oficial, indicar a pendência e não inventar contato. Usar apenas contatos autorizados em desenvolvimento.
- Manter estatísticas no Dashboard e controles no Farm ativo. Usar modais próprios em português em vez de alertas do navegador. Zerar apenas o tempo, respeitando a preferência persistente inclusive nos futuros atalhos.

## Farm ativo

- Usar o plugin oficial de atalhos globais do Tauri 2. Ctrl+F9 alterna o cronômetro e Ctrl+F10 solicita zerar. Respeitar a captura, desativação e confirmação. Não mudar o foco de outros aplicativos nem enviar eventos ao jogo.
- Manter milissegundos e compatibilidade com tempos anteriores em segundos. O mapa visualizado nunca determina o alvo dos atalhos.
- Preservar edições durante a navegação. Só alterar dados de mapas concluídos por edição explícita. Usar imagens de itens somente nas origens permitidas.

## Distribuição

- Usar apenas releases estáveis do repositório oficial, HTTPS, versão e assinatura Tauri verificadas, confirmação e backup antes da instalação. Não versionar segredos nem publicar sem autorização. Seguir docs/ATUALIZACOES.md.

## Mercado inteligente

- Verificar o vencimento por liga e categoria também durante o uso. Consultar somente categorias elegíveis, em série, sem duplicar a fila. Revalidar com ETag e respeitar Cache-Control e Retry-After também em atualizações manuais.
- Preservar valor, origem e data dos lançamentos na inclusão. Não usar o catálogo atual para reavaliar mapas, preencher datas desconhecidas ou recuperar preços históricos de backups antigos.
- Mercado somente para consulta. Preservar preços manuais legados sem aplicá-los a novos registros. Manter a precisão até a exibição.
- Distinguir sem cotação, preço manual, indisponibilidade parcial e mercado offline. Nunca exibir equivalências sem uma referência positiva disponível.
- Não distribuir publicamente sem configurar a identificação oficial do projeto.

## Verificações

Nas mudanças de integração, compilar antes de executar npm run test:native em perfil isolado. Separar evidências nativas dos testes simulados.

Execute npm test, npm run test:ui e as verificações de compilação aplicáveis. Nunca use o perfil real do usuário para testes de escrita. Respeite a versão autorizada.
