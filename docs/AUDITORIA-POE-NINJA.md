# EFT 1.2.5 — contato, mercado e distribuição

Revisão de 28/12/2026 sobre o código de 5539ab7. As recomendações abaixo aguardam decisão do proprietário. O escopo inclui o código publicado e uma futura distribuição Windows x64. O relatório não constitui uma licença de terceiros.

## Contato e verificação

Contato público do projeto [exilefarmtracker@proton.me](mailto:exilefarmtracker@proton.me). O [cliente Rust](../src-tauri/src/main.rs) já lê EFT_PUBLIC_CONTACT durante a compilação. O padrão local está em [.cargo/config.toml](../.cargo/config.toml). O valor esperado no cabeçalho das consultas de ligas e preços é `ExileFarmTracker/1.2.5 (Windows; PoE2; exilefarmtracker@proton.me)`. Um valor externo pode substituir o padrão. O executável antigo exige recompilação para receber o contato. O WebView busca imagens separadamente, sem esse User-Agent Rust.

No [ambiente de distribuição](https://github.com/PedroFiorenzano/exile-farm-tracker/settings/environments), usar eft-release → Environment variables → EFT_PUBLIC_CONTACT com o endereço acima, sem aspas ou prefixo mailto. O [workflow](../.github/workflows/release.yml) já mapeia vars.EFT_PUBLIC_CONTACT. Usar uma [variável pública do GitHub](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables), sem dados de login. Não acionar a publicação para testar o cadastro.

## Regras e comparação

A [referência oficial do PoE.ninja](https://poe.ninja/docs/api) permite os endpoints econômicos documentados. Não estabelece pedido prévio para essas rotas. A orientação específica para desktop é passar por backend próprio com cache. Não encontrei dispensa para baixas quantidades de usuários, limite numérico garantido, SLA, autorização irrestrita de redistribuição ou licença de ícones. O serviço pode bloquear uso excessivo e alterar rotas. Não reproduzir o site, utilizar a sessão do jogador ou acessar endpoints internos de personagens, builds, autenticação ou perfis.

| Tema | Situação verificada | Ação recomendada |
|---|---|---|
| Escopo | GET /poe2/api/economy/leagues e /poe2/api/economy/exchange/current/overview. O cliente passa o id da liga e type. As 15 categorias coincidem com as documentadas. A primeira entrada define a temporária e o filtro local exclui modalidades indesejadas. | Manter apenas as rotas documentadas e acompanhar alterações. |
| Aplicativo desktop | O processo Tauri/Rust roda em cada PC. O tráfego cresce com instalações, sem cache compartilhado. | Antes de distribuir, priorizar agregação em backend próprio e confirmar as condições de compartilhamento. Avaliar o histórico de Currency Exchange da GGG sugerido pelo PoE.ninja, sem presumir equivalência de dados nem autorização para migrar. |
| Identificação | Nome, plataforma e versão no User-Agent. O contato foi verificado na configuração de compilação do teste Rust. | Recompilar e validar a identificação no pacote futuro. Não confundir HTTP 200 com aprovação para distribuição. |
| Frequência | [app.js](../ui/app.js) verifica localmente a cada minuto. [pricing.js](../ui/pricing.js) percorre a fila em série, com pausa de 850 ms após uma tentativa normal. O PoE.ninja descreve dados de PoE2 aproximadamente horários e cache HTTP de cerca de cinco minutos. | A verificação local não implica consulta por minuto. Manter coleta econômica espaçada, com dispersão aleatória e deduplicação central. O intervalo local não é uma franquia de requisições. |
| Cache | ETag, If-None-Match e 304, separação por liga e categoria. Preços inadequados não renovam o cache. O código usa o maior prazo entre uma hora e max-age, ignora Age e não distingue integralmente as janelas de obsolescência. | Separar o prazo de exibição como atual da frequência de nova coleta. Quando expirar, identificar o preço como histórico com horário. Revalidar antes de reutilizar como atual. Uma resposta 304 ainda conta como requisição. |
| Diretivas | no-store bloqueia a nova gravação. Preços com no-cache são marcados para revalidação, mas podem continuar no catálogo anterior e aguardar uma hora. [leagues.js](../ui/leagues.js) não trata no-cache. Não há política completa para must-revalidate ou limite de uso após falha. | Respeitar as diretivas inclusive em 304. Distinguir dado histórico de resposta reutilizável. Não descartar o histórico dos mapas. Ver [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111.html). |
| HTTP 429 | Pausa persistente de pelo menos dez minutos, ampliada quando Retry-After em segundos ou data exige mais. Cotações interrompem a fila. Ligas possuem controle separado e uma falha pode ser seguida por consulta ao outro serviço. | Compartilhar bloqueio por origem entre filas e instâncias. Adotar recuo progressivo com aleatoriedade. Não fazer teste de saturação contra o provedor. Ver [RFC 6585](https://www.rfc-editor.org/rfc/rfc6585.html#section-4). |
| Dados e crédito | O README credita a fonte e o Mercado identifica as cotações. A referência descreve ícones e dados, sem regra específica de atribuição localizada. | Manter o crédito visível e linkar a fonte. Confirmar permissão para republicar preços transformados, armazenar e exibir ícones. Não aplicar GPL aos dados de terceiros. |

### Evidência de cache

Em uma consulta direta de auditoria à categoria Currency, a resposta HTTP 200 incluiu ETag, Age de 367 s e `public, max-age=600, stale-while-revalidate=300, stale-if-error=86400`. Naquele instante sobravam aproximadamente 233 segundos de frescor HTTP antes de outros ajustes de trânsito. O EFT poderia exibir essa amostra como atual por uma hora. Os cabeçalhos observados em uma resposta não fixam a política das demais. Não é preciso consultar a cada 233 segundos para corrigir a apresentação.

## Impacto de acesso simultâneo

Modelo aritmético, sem teste de carga. Uma instalação recém-iniciada com uma liga selecionada e cache vazio solicita uma lista e 15 categorias. Em operação ideal, uma rodada por hora durante 24 horas, com todas as categorias válidas. A média dilui o pico. Os números excluem ícones, atualizações de software, novas tentativas e múltiplas instâncias.

| Usuários | Consultas por rodada de uma liga | Média por segundo | Consultas em 24 h | Rodada com duas ligas frias |
|---:|---:|---:|---:|---:|
| 10 | 160 | 0,044 | 3.840 | 310 |
| 100 | 1.600 | 0,444 | 38.400 | 3.100 |
| 1.000 | 16.000 | 4,444 | 384.000 | 31.000 |
| 10.000 | 160.000 | 44,444 | 3.840.000 | 310.000 |

Uma partida sincronizada pode concentrar uma primeira onda de N chamadas de ligas e até N por categoria nas ondas seguintes. Só as 14 pausas entre 15 categorias somam 11,9 segundos, além da latência. Uma instalação sem liga escolhida começa pela lista. Com cache válido, pode não haver tráfego. Para três categorias sempre vazias e repetidas a cada dez minutos, uma aproximação passa a 1 + 12 + 3 × 6 = 31 consultas por hora por cliente, mesmo em uma liga.

### Alternativas e custos

1. Sem infraestrutura nova, restringir a validação a uso local e esclarecer o acesso direto. A documentação não indica tarifa por chamada nem assegura disponibilidade gratuita em escala.
2. Proposta sujeita a aprovação e aos direitos de dados. Uma única coleta compartilhada por hora, com trava por liga e categoria, revalidação condicional e publicação de um resumo por liga. Na hipótese ideal são 16 ou 31 consultas por hora na origem, 384 ou 744 por dia, independentemente de N. Caches regionais isolados ou repetições simultâneas podem elevar esse valor. Limitar rotas e parâmetros e não repassar dados pessoais ou identificadores do jogador.
3. Um resumo por usuário por hora, incluindo ligas, gera 240, 2.400, 24.000 ou 240.000 acessos diários ao intermediário nos quatro cenários. [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/) informa 100.000 requisições dinâmicas por dia no plano gratuito, com 10 ms de CPU por invocação. O plano pago parte de US$ 5/mês, com cobrança adicional conforme consumo. Se o resumo for estático, avaliar hospedagem de arquivos estáticos, com [limites próprios](https://developers.cloudflare.com/workers/platform/limits/). Uma função dinâmica com cache não se torna automaticamente um arquivo estático. Considerar CPU, armazenamento, agendamento, tráfego e disponibilidade. Nenhuma infraestrutura foi contratada.

## Ativos visuais e direitos

- **referencia.png** está no repositório desde ff4c75c. A imagem é um conceito visual com dados ilustrativos. O bloco C2PA contém referências a ChatGPT e OpenAI Media Service. Não foi validada a cadeia criptográfica desse bloco. A configuração Tauri empacota ui/ e não inclui essa imagem na lista de recursos. A imagem já está acessível no código público. Os [termos da OpenAI](https://openai.com/policies/terms-of-use/) tratam da relação com o titular da conta e não eliminam direitos de terceiros. Registrar a procedência, o titular, os insumos e a permissão de publicação aplicável à geração original.
- **src-tauri/icons/icon.ico** entrou no mesmo commit. Contém cinco representações de um emblema dourado sobre fundo escuro e é configurado para o aplicativo Windows. Não foi encontrada comprovação de criação ou licença específica. Obter declaração de autoria ou autorização de reprodução e redistribuição, ou substituí-lo mediante aprovação.
- **Ícones remotos** são exibidos via WebView com carregamento sob demanda, sem referenciador, e filtro para assets.poe.ninja/poe2/items em [farm.js](../ui/farm.js) e [records.js](../ui/records.js). As URLs podem ficar nos registros. A busca das imagens tem cache e tráfego próprios, fora da fila de preços. Não presumir licença de hotlink, espelhamento ou inclusão no pacote. Solicitar orientação ao PoE.ninja e, para arte do jogo, ao respectivo titular.
- Os [termos da GGG, seções 4, 6 e 7](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) reservam direitos e limitam cópia, exibição e distribuição. As [diretrizes para terceiros](https://www.pathofexile.com/developer/docs) recomendam um aviso visível de ausência de afiliação e endosso. O README contém aviso de independência. Não localizei aviso equivalente na interface. Propor inclusão em Configurações antes de distribuir. O EFT não usa a API autenticada da GGG e não deve inventar um cliente OAuth.

## Avisos para distribuição

A revisão específica do instalador e os avisos pendentes estão na [análise de licenças](LICENCAS.md#revisão-do-instalador-windows-125).

## Mensagem para revisão do proprietário — não enviada

**Subject — PoE2 economy API usage and attribution for Exile Farm Tracker**

Hello poe.ninja team,

I maintain Exile Farm Tracker, an independent open-source Windows desktop app for recording Path of Exile 2 farming sessions and comparing profitability. The source is available at https://github.com/PedroFiorenzano/exile-farm-tracker. We are reviewing our integration before distributing installers.

Our current test version requests the documented PoE2 economy leagues and Exchange overview endpoints directly from each PC. It requests up to 15 categories per selected league in sequence, normally hourly, using ETags and Retry-After. Empty categories may be retried after ten minutes. Our intended User-Agent is ExileFarmTracker/1.2.5 (Windows; PoE2; exilefarmtracker@proton.me).

We understand that you recommend a shared backend. Would you permit a limited direct-access pilot, and what request budget or concurrency limits should we observe? For public distribution, may we cache and serve a reduced hourly price snapshot for the current softcore league and Standard through our own backend? Are there retention, historical price, attribution or linking requirements?

May the app display item icons directly from assets.poe.ninja, and is any separate permission required from the rights holders for display, caching or redistribution? We credit poe.ninja and do not use player sessions or private endpoints.

Thank you for your guidance.

Exile Farm Tracker — exilefarmtracker@proton.me
