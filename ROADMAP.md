# Exile Farm Tracker

Etapa inicial concluída com Git local, cópia externa dos dados e documentação. A v1.0.1 apresentou problemas na validação manual. A v1.2.5 parte de 653f314. A v1.3.0 continua reservada para uma etapa futura.

## Roadmap aprovado

### V1.0.1 — Estabilidade

- Corrigir todos os problemas P0 identificados no diagnóstico.
- Impedir a sobrescrita de dados corrompidos.
- Implementar mecanismos de recuperação e backup.
- Corrigir o tratamento de falhas de salvamento.
- Fortalecer a validação e segurança das importações.
- Corrigir filtros do histórico.
- Corrigir exportação CSV.
- Corrigir a precisão visual das moedas.
- Adaptar os testes de interface para Windows.
- Atualizar a documentação.

#### Ligas dinâmicas do Path of Exile 2

- Usar exclusivamente a lista dinâmica de https://poe.ninja/poe2/api/economy/leagues para novos farms, sem listas fixas e sem depender de OAuth da GGG.
- Consultar ao iniciar e periodicamente, respeitando validade do cache, limites da API e intervalos de novas tentativas.
- Usar o identificador oficial id e destacar a primeira liga como temporária atual, conforme https://poe.ninja/docs/api.
- Quando a API deixar de listar uma liga, removê-la da seleção de novos farms. Se era a selecionada, solicitar outra ao usuário.
- Preservar integralmente o histórico, os preços registrados e a liga original das sessões. Nunca alterar automaticamente a liga de uma sessão.
- Isolar históricos e cotações por liga. Nunca usar Standard como substituição silenciosa.
- Em caso de indisponibilidade ou resposta inválida, manter a última lista válida e informar o usuário.

### V1.0.2 — Correção do mercado e do fluxo de farm

- Carregamento inicial das 15 categorias Exchange e atualização ao trocar de liga antecipados da v1.2.0. Verificação nativa da ponte do WebView ao PoE.ninja.
- Validação de conteúdo do cache por liga e categoria, diagnóstico de preços indisponíveis e manutenção da entrada manual.
- Seleção dinâmica apenas da liga temporária Softcore atual e de Standard, quando listadas. Cabeçalho sincronizado, alterações pendentes identificadas e confirmação de pausa com preservação da sessão.
- Modais do EFT e preferência persistente para zerar apenas o tempo. Dashboard estatístico e Farm ativo operacional.
- Remoção do contato pessoal da interface e das consultas. Identificação do projeto via EFT_PUBLIC_CONTACT.

### V1.1.0 — Experiência de uso (implementada e testada)

- Unificar os controles de iniciar, pausar e retomar o cronômetro em um único botão.
- Manter o botão de zerar separado.
- Implementar atalhos globais configuráveis para ambos os controles.
- Permitir que os atalhos funcionem enquanto o Path of Exile 2 estiver em primeiro plano.
- Detectar conflitos entre atalhos.
- Proteger contra reinicializações acidentais.
- Armazenar o tempo em milissegundos.
- Tornar todos os botões numerados dos mapas clicáveis.
- Permitir visualizar e editar tempo, investimentos, drops, mortes e observações dos mapas anteriores.
- Navegar entre mapas sem interromper o cronômetro do mapa ativo.
- Recalcular as estatísticas após alterações.
- Preservar campos ainda não salvos durante a navegação.

- Pesquisa com teclado, aliases em português, ícones de itens disponíveis, edição de quantidades e agrupamento por tipo e preço.

### V1.2.0 — Mercado inteligente (implementada e testada, aguardando validação manual)

- Priorizar a integração existente com PoE.ninja.
- Manter testes de integração das categorias, do cache, da origem e do horário dos preços implementados na corretiva.
- Revalidação periódica por categoria, sem duplicação e com conservação do último preço válido.
- Estado e idade do mercado, busca, categorias, ordenação e equivalências em Divine, Exalted e Chaos.
- Preços manuais reversíveis e gravação de origem e data nos lançamentos. Não atribuir metadados fictícios ao histórico legado.
- Avaliar o proxy de cache recomendado pelo PoE.ninja antes da distribuição em escala.

- Permitir remover substituições manuais.
- Preservar os preços históricos.
- Não utilizar preços de Standard silenciosamente quando outra liga estiver selecionada.

### V1.2.5 — Homologada com ressalva

- Mercado de consulta, sessões rápidas e preparação do atualizador Tauri para GitHub Releases.
- A pesquisa por nomes em português pode falhar. Correção adiada, sem bloquear a publicação do código.
- Repositório oficial criado. Contato oficial definido. Distribuição de instaladores ainda depende da revisão de uso da API e dos ativos, dos avisos de licença, da assinatura e da validação do atualizador.

### V1.3.0 — Banco de dados e captura acumulativa de itens por texto (não iniciada)

- Validar primeiro o formato copiado pelo PoE2 e as regras aplicáveis da GGG. Priorizar o protótipo textual antes do reconhecimento visual por área.
- Ativar e desativar o modo por hotkey configurável. O jogador aponta o mouse e usa Ctrl+C manualmente em cada item.
- Interpretar localmente a área de transferência, identificar nome e quantidade, associar ao catálogo do PoE.ninja e acumular em lista temporária com tratamento de duplicações acidentais.
- Conferir e editar em overlay. Exigir confirmação antes de registrar drops no mapa ativo. Compartilhar futuramente essa estrutura de conferência e registro com a captura visual.
- Sem programas externos exigidos do jogador, leitura da memória do jogo ou automação de comandos no jogo.


- Migrar para SQLite com segurança.
- Preservar integralmente os dados existentes.
- Modularizar o código gradualmente.
- Implementar versões de estratégias.
- Separar históricos por conta, personagem e liga.
- Implementar backups automáticos e recuperação.

### V1.4.0 — Integração GGG

- Implementar autenticação oficial OAuth com PKCE.
- Permitir vinculação da conta GGG.
- Listar os personagens de Path of Exile 2.
- Permitir selecionar o personagem utilizado.
- Identificar automaticamente a liga do personagem.
- Sincronizar as cotações com a liga correspondente.
- A intenção final do proprietário é exigir a vinculação da conta para utilização normal do aplicativo.
- Enquanto o registro de aplicações OAuth estiver indisponível, preservar o modo manual para não impedir o uso do EFT.
- Não simular autenticação real nem utilizar APIs privadas como alternativa.
- Manter tokens fora do localStorage e dos backups.

### V1.5.0 — Estatísticas avançadas

- Gráficos de evolução patrimonial.
- Lucro acumulado.
- Divine por hora.
- Mediana de lucro por mapa.
- Consistência das estratégias.
- Comparação entre sessões.
- Ranking por liga e personagem.
- Rentabilidade com e sem drops excepcionais.
