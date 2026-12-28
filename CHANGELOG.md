# Histórico de alterações

## 1.2.5 — 28/12/2026

- Mercado de consulta com categorias disponíveis, equivalências, aliases e valores monetários em português brasileiro. Preços manuais antigos preservados sem substituir novas cotações.
- Sessões rápidas de 5 ou 10 mapas e quantidade personalizada. Rateio por uso e lucro líquido por tempo registrado preservados.
- Configurações de atualização, consentimento, backup, progresso e validação nativa de origem, versão e assinatura. Workflow manual para rascunho no GitHub. Distribuição oficial e teste entre versões assinadas pendentes.

## 1.2.0 — 28/12/2026

- Revalidação periódica do mercado por categoria com validade, repetição controlada e fila sem consultas simultâneas duplicadas.
- Última atualização, idade, estado, origem, filtros e ordenação por nome e valor. Equivalências em Divine, Exalted e Chaos pelas referências disponíveis na liga.
- Cadastro, edição e remoção de preços manuais sem substituir os dados do PoE.ninja.
- Origem e data de cotação nos novos lançamentos. Edições explícitas de nome ou preço ficam identificadas. Valores, históricos e formatos de backup anteriores preservados.
- Consulta nativa das duas ligas, teste de alterações manuais com lucro histórico preservado e verificação da revalidação por relógio controlado.

## 1.1.0 — 28/12/2026

- Controle único de início, pausa e retomada. Medição em ms e atalhos globais configuráveis pelo plugin oficial do Tauri.
- Seleção de mapas numerados, rascunhos em navegação, edição dos registros históricos e retorno ao mapa ativo.
- Busca com teclado, aliases, imagens do PoE.ninja e edição de quantidades.
- Validação do aplicativo minimizado com janela de teste externa em primeiro plano.

## 1.0.2 — 28/12/2026

- Corrigido o bloqueio da consulta de preços por ausência de contato pessoal. O cliente Rust usa apenas a configuração pública do projeto. A interface indica a ausência de contato oficial.
- Carregamento automático por liga das 15 categorias econômicas, com conversão, prévia de preço e total, entrada manual, ETag e diagnóstico de respostas vazias, erros e indisponibilidade.
- Seletor no cabeçalho limitado à temporada Softcore e Standard conforme a API. Avisos de alterações pendentes e confirmação para pausar a sessão anterior.
- Dashboard de estatísticas separado dos controles de Farm ativo. Modais próprios para troca, restauração, exclusão e reinicialização com preferência persistente.
- Testes de integração no executável nativo em perfil WebView2 temporário.

## 1.0.1 — 28/12/2026

- Ligas obtidas dinamicamente pelo Rust com cache, ETag, aviso de indisponibilidade e seleção explícita. A primeira entrada identifica a liga temporária atual.
- Histórico de ligas encerradas acessível sem disponibilizá-las para novos farms. Sessões e preços continuam vinculados à liga original.
- Inicialização protegida contra dados ilegíveis, cópia de recuperação e cancelamento de alterações em falhas de gravação.
- Validação de backups e estratégias, incluindo campos numéricos, referências, IDs, cotações e rascunhos.
- Busca por data do mapa e CSV filtrado com identificação de personagem, UTF-8 e tratamento de fórmulas.
- Maior precisão para preços fracionários. A identidade visual e o formato dos registros finalizados foram mantidos.
- Testes de interface migrados de Python para Playwright em Node.js no Windows e testes de regressão adicionados.

## 1.0.0

Versão original importada no Git local com estratégias, sessões, cronômetro, registro manual de mapas, histórico, cotações, metas e backups JSON.
