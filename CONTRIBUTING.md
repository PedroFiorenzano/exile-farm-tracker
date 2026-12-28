# Como contribuir com o Exile Farm Tracker

Consulte o [README](README.md) para preparar o ambiente Windows e o [roadmap](ROADMAP.md) para conhecer as prioridades do projeto.

## Relatar um problema

Pesquise as [issues existentes](https://github.com/PedroFiorenzano/exile-farm-tracker/issues) antes de abrir uma nova. Informe a versão do EFT e do Windows, os passos para reproduzir, o resultado esperado e o observado. Para problemas de mercado, inclua a liga, a categoria e se havia conexão.

Use exemplos fictícios identificados como dados de teste. Oculte nomes de personagens, contas e caminhos pessoais nas capturas. Não envie backups reais, tokens, chaves, senhas ou dados do perfil do WebView2. Para falhas de segurança, use o canal privado do GitHub se disponível. Evite expor detalhes sensíveis em issues públicas.

## Propor uma mudança

1. Para alterações maiores, discuta a proposta em uma issue antes de implementá-la.
2. Crie um fork e uma branch a partir de `main`. Mantenha cada pull request focado em um objetivo.
3. Preserve a interface em português brasileiro, a identidade visual, os dados históricos e o funcionamento offline. Não automatize ações no jogo nem leia a memória do processo.
4. Adicione testes para o comportamento alterado e atualize a documentação pertinente. Não envie artefatos de compilação, instaladores ou arquivos de configuração pessoal.
5. Abra um pull request para `main`. Explique o problema, a solução, os testes realizados e as limitações. Inclua capturas sem dados pessoais se houver mudanças visuais.

## Validação local

Na raiz do projeto, execute no PowerShell.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run test:ui
cargo test --manifest-path src-tauri/Cargo.toml --locked
git diff --check
```

Os testes de interface usam uma ponte simulada. Para mudanças na integração nativa, consulte as instruções de teste do README. Use um perfil de teste isolado e respeite os limites das APIs. Descreva no pull request quais verificações dependem de acesso externo ou não puderam ser concluídas.

## Licenciamento das contribuições

Ao enviar código próprio para incorporação ao EFT, você concorda em disponibilizá-lo sob a [GNU GPL versão 3 exclusivamente](LICENSE) (`GPL-3.0-only`) e confirma que pode fazê-lo. Preserve os avisos de autoria e indique as alterações realizadas.

Identifique a origem, a versão e a licença de cada nova dependência ou trecho de terceiros. Inclua as atribuições necessárias e atualize a [análise de licenças](docs/LICENCAS.md). Para imagens, ícones e dados, documente a origem e a autorização de uso e redistribuição. Não inclua material cuja permissão seja incerta.
