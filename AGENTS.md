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

## Verificações

Execute npm test, npm run test:ui e as verificações de compilação aplicáveis. Nunca use o perfil real do usuário para testes de escrita. Respeite a versão autorizada.
