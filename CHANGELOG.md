# Histórico de alterações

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
