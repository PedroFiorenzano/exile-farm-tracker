# Licenças do EFT 1.2.5

O [texto oficial da GNU GPLv3](https://www.gnu.org/licenses/gpl-3.0.txt) está em [LICENSE](../LICENSE). A escolha do projeto é [GPL-3.0-only](https://spdx.org/licenses/GPL-3.0-only.html). A referência a versões posteriores no exemplo de aplicação ao fim do documento faz parte do texto oficial e não amplia essa escolha.

## Escopo da análise

Foram comparados os metadados de licença dos pacotes fixados em package-lock.json e Cargo.lock, incluindo dependências transitivas e opcionais. O inventário abaixo identifica versões distintas separadamente. O filtro Cargo para Windows x64 inclui dependências de compilação. A presença no inventário não demonstra que um pacote inteiro seja distribuído no executável.

Não foi identificada incompatibilidade incontornável com a GPLv3 nas expressões declaradas. Essa triagem não substitui a revisão do conteúdo do instalador, dos arquivos incorporados e dos avisos individuais antes da distribuição.

## Condições relevantes

- **Licenças permissivas.** MIT, BSD de três cláusulas, ISC, Zlib e variantes permissivas admitem a combinação, observadas suas condições de atribuição, avisos, identificação de alterações e restrições ao uso de nomes. A [Apache Software Foundation](https://www.apache.org/licenses/GPL-compatibility.html) explica a compatibilidade da Apache-2.0 com a GPLv3. Preserve também os avisos NOTICE aplicáveis.
- **Escolhas e obrigações cumulativas.** Em expressões OR, escolha uma opção compatível e registre a escolha na distribuição. A barra em declarações antigas do Cargo representa alternativas. Por exemplo, r-efi oferece MIT como alternativa à LGPL. Em expressões AND, cumpra todas as condições, como em ring, brotli e dpi. Confira também os arquivos LICENSE-BoringSSL e LICENSE-other-bits de ring. A exceção LLVM acompanha a licença Apache quando indicada.
- **MPL-2.0.** cssparser, cssparser-macros, dtoa-short, option-ext e selectors têm copyleft por arquivo. Não foi localizado aviso específico de incompatibilidade com licenças secundárias nos fontes Rust, manifestos e READMEs inspecionados. Confirme a procedência dos arquivos e as condições da seção 3.3 antes de combiná-los. Preserve os avisos e mantenha disponíveis sob MPL os fontes cobertos, inclusive alterações. Observe as [orientações da Mozilla para combinar MPL e GPL](https://www.mozilla.org/en-US/MPL/2.0/combining-mpl-and-gpl/).
- **Dados incorporados.** Preserve os avisos da [Unicode-3.0](https://www.unicode.org/license.txt) para código e dados abrangidos. Ao compartilhar dados cobertos de webpki-roots ou webpki-root-certs, acompanhe-os do texto da [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/).
- **Ferramentas.** As dependências npm são de desenvolvimento. Confirme separadamente os termos dos componentes efetivamente empacotados, como partes do NSIS e componentes Microsoft WebView2. A licença de um wrapper Rust não cobre automaticamente o runtime ou o SDK do fornecedor.

## Antes de distribuir um instalador

1. Identifique o conteúdo efetivo do pacote. Reúna os textos das licenças, atribuições e avisos exigidos pelas versões distribuídas. Este inventário não substitui esses textos.
2. Inclua a GPLv3 e os avisos aplicáveis. Disponibilize o código-fonte correspondente à versão binária, incluindo modificações e scripts necessários à compilação e instalação, conforme as seções 1, 5 e 6 da GPLv3. Em uma distribuição por download, indique junto ao binário o acesso equivalente e gratuito aos fontes correspondentes.
3. Confirme separadamente a permissão de redistribuição de cada recurso visual, inclusive referencia.png e src-tauri/icons/icon.ico. A licença do código não atesta a titularidade desses arquivos. Marcas, imagens do jogo, ícones remotos e dados da Grinding Gear Games, do PoE.ninja ou de outros titulares seguem seus próprios termos. Consulte as [diretrizes da API](https://poe.ninja/docs/api).
4. Repita a análise quando os arquivos de trava, as plataformas ou o empacotamento mudarem.

## Revisão do instalador Windows 1.2.5

Em 28/12/2026, a inspeção do script local gerado pelo Tauri em src-tauri/target/release/nsis/x64/installer.nsi mostrou LICENSE vazio, compressor LZMA e WebView2 em downloadBootstrapper. O arquivo de configuração do Tauri não lista um pacote de avisos como recurso. O repositório possui GPL e inventário, mas o script examinado não demonstra entrega desses materiais ao usuário. A configuração não foi alterada nesta revisão.

A árvore Cargo para Windows x64 com arestas normais contém 266 pacotes externos distintos por nome e versão. Esse recorte ainda inclui macros e não prova quais trechos estão no binário final. A conferência das raízes dos pacotes apontou cinco sem arquivo de licença ou COPYING de nome convencional nessa posição. Para alloc-stdlib, selectors, webview2-com, webview2-com-macros e webview2-com-sys, localizar os textos e avisos no código e repositório da versão correspondente. A ausência na raiz não significa ausência de licença.

Antes da distribuição, preparar uma pasta de licenças acessível também após instalar e um arquivo de avisos com os seguintes itens.

- GPLv3 integral, avisos de autoria, alterações, garantia e endereço dos fontes correspondentes ao binário, com instruções e scripts de compilação. O arquivo LICENSE do projeto contém as condições nas seções 4 a 6.
- Textos e atribuições das licenças escolhidas para as dependências de fato distribuídas. Para MIT, BSD e ISC preservar copyrights, permissões e isenções pertinentes. Incluir Apache-2.0 e reproduzir os avisos aplicáveis dos arquivos NOTICE. Conferir o material incorporado de ring e o conteúdo de cfg_aliases/NOTICES.md se houver material redistribuído.
- Texto e instruções de acesso aos fontes MPL-2.0 dos arquivos cobertos, incluindo alterações. Verificar os avisos Unicode e incluir a CDLA-Permissive-2.0 para os dados distribuídos de webpki-roots.
- Conferir o núcleo e os plug-ins do [NSIS](https://nsis.sourceforge.io/License) e a licença do compressor efetivamente usado. A página do NSIS distingue zlib/libpng para o núcleo e CPL 1.0 para o módulo LZMA. Avaliar os termos do instalador separadamente do código do EFT.
- Revisar o loader, o SDK e o bootstrapper conforme a [documentação de distribuição do WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution). O modo observado prevê baixar o bootstrapper quando necessário. Não considerar a licença MIT dos wrappers suficiente para todos os componentes.
- Validar o pacote instalado em perfil isolado e a disponibilidade dos fontes e avisos. O estado desta lista é pendente. Nenhum instalador novo foi gerado.

## Como conferir os metadados

Use a seção packages do package-lock.json, excluindo a raiz, e os comandos abaixo. Exclua o próprio EFT da contagem de dependências. Os caminhos locais produzidos pelo Cargo devem permanecer fora do repositório.

```powershell
cargo metadata --manifest-path src-tauri/Cargo.toml --locked --format-version 1
cargo metadata --manifest-path src-tauri/Cargo.toml --locked --format-version 1 --filter-platform x86_64-pc-windows-msvc
```

## npm (15 pacotes)

### Apache-2.0 OR MIT (12)

`@tauri-apps/cli-darwin-arm64@2.13.1`, `@tauri-apps/cli-darwin-x64@2.13.1`, `@tauri-apps/cli-linux-arm-gnueabihf@2.13.1`, `@tauri-apps/cli-linux-arm64-gnu@2.13.1`, `@tauri-apps/cli-linux-arm64-musl@2.13.1`, `@tauri-apps/cli-linux-riscv64-gnu@2.13.1`, `@tauri-apps/cli-linux-x64-gnu@2.13.1`, `@tauri-apps/cli-linux-x64-musl@2.13.1`, `@tauri-apps/cli-win32-arm64-msvc@2.13.1`, `@tauri-apps/cli-win32-ia32-msvc@2.13.1`, `@tauri-apps/cli-win32-x64-msvc@2.13.1`, `@tauri-apps/cli@2.13.1`

### Apache-2.0 (2)

`playwright-core@1.66.1`, `playwright@1.66.1`

### MIT (1)

`prettier@3.10.3`

## Cargo para Windows x64 MSVC (299 pacotes)

### (MIT OR Apache-2.0) AND Unicode-3.0 (1)

`unicode-ident@1.0.27`

### 0BSD OR MIT OR Apache-2.0 (1)

`adler2@2.0.1`

### Apache-2.0 / MIT (1)

`fnv@1.0.7`

### Apache-2.0 AND ISC (1)

`ring@0.17.14`

### Apache-2.0 AND MIT (1)

`dpi@0.1.2`

### Apache-2.0 OR BSL-1.0 (1)

`ryu@1.0.23`

### Apache-2.0 OR ISC OR MIT (2)

`hyper-rustls@0.27.11`, `rustls@0.23.49`

### Apache-2.0 OR MIT (33)

`atomic-waker@1.1.2`, `autocfg@1.5.2`, `bit-set@0.11.1`, `bit-vec@0.10.2`, `cargo_toml@1.0.1`, `const-oid@0.10.3`, `ctor@1.0.15`, `equivalent@1.0.3`, `fastrand@2.5.0`, `global-hotkey@0.8.0`, `idna_adapter@1.2.2`, `indexmap@1.9.3`, `indexmap@2.15.0`, `muda@0.22.3`, `pin-project-lite@0.2.19`, `rustc-hash@2.1.5`, `tauri-build@2.8.1`, `tauri-codegen@2.8.1`, `tauri-macros@2.8.1`, `tauri-plugin-global-shortcut@2.4.1`, `tauri-plugin-updater@2.14.1`, `tauri-plugin@2.8.1`, `tauri-runtime-wry@2.14.0`, `tauri-runtime@2.13.1`, `tauri-utils@2.11.1`, `tauri@2.13.1`, `utf8_iter@1.1.0`, `utf_types@1.0.0`, `uuid@1.30.0`, `window-vibrancy@0.8.1`, `wry@0.58.2`, `zeroize@1.9.2`, `zeroize_derive@1.5.0`

### Apache-2.0 (2)

`sync_wrapper@1.0.3`, `tao@0.38.0`

### BSD-3-Clause AND MIT (1)

`brotli@9.1.6`

### BSD-3-Clause (3)

`alloc-no-stdlib@3.0.0`, `alloc-stdlib@0.3.0`, `subtle@2.6.1`

### BSD-3-Clause/MIT (1)

`brotli-decompressor@6.4.2`

### CC0-1.0 OR MIT-0 OR Apache-2.0 (2)

`constant_time_eq@0.6.2`, `dunce@1.0.5`

### CDLA-Permissive-2.0 (1)

`webpki-roots@1.0.12`

### ISC (2)

`rustls-webpki@0.103.17`, `untrusted@0.9.0`

### MIT OR Apache-2.0 OR Zlib (3)

`lru-slab@0.1.3`, `raw-window-handle@0.6.2`, `static_vcruntime@3.0.0`

### MIT OR Apache-2.0 (149)

`adler32furious@0.1.2`, `anyhow@1.0.105`, `base64@0.22.1`, `base64@0.23.1`, `bitflags@2.13.2`, `block-buffer@0.12.3`, `camino@1.2.6`, `cargo-platform@0.3.5`, `cc@1.16.0`, `cfg-if@1.0.5`, `chacha20@0.10.2`, `cookie@0.18.4`, `cpufeatures@0.3.2`, `crc32fast@1.5.6`, `crossbeam-channel@0.5.17`, `crossbeam-utils@0.8.23`, `crypto-common@0.2.2`, `deranged@0.5.9`, `digest@0.11.3`, `dirs-sys@0.5.0`, `dirs@7.0.0`, `displaydoc@0.2.7`, `dtoa@1.0.11`, `dyn-clone@1.0.20`, `erased-serde@0.4.12`, `fdeflate@0.3.7`, `find-msvc-tools@0.1.18`, `flate2@1.2.0`, `form_urlencoded@1.2.3`, `futures-channel@0.3.34`, `futures-core@0.3.34`, `futures-io@0.3.34`, `futures-macro@0.3.34`, `futures-sink@0.3.34`, `futures-task@0.3.34`, `futures-util@0.3.34`, `getrandom@0.2.17`, `getrandom@0.3.4`, `getrandom@0.4.4`, `glob@0.3.4`, `hashbrown@0.12.3`, `hashbrown@0.17.2`, `heck@0.5.0`, `html5ever@0.40.1`, `http@1.6.0`, `httparse@1.10.1`, `hybrid-array@0.4.16`, `idna@1.1.0`, `ipnet@2.12.3`, `itoa@1.0.19`, `jsonptr@0.8.2`, `keyboard-types@0.7.0`, `keyboard-types@0.8.3`, `libc@0.2.192`, `lock_api@0.4.14`, `log@0.4.35`, `markup5ever@0.40.0`, `mime@0.3.18`, `num-conv@0.2.2`, `once_cell@1.21.4`, `parking_lot@0.12.5`, `parking_lot_core@0.9.12`, `percent-encoding@2.3.2`, `png@0.18.1`, `powerfmt@0.2.1`, `proc-macro2@1.0.113`, `quinn-proto@0.11.19`, `quinn-udp@0.5.16`, `quinn@0.11.12`, `quote@1.0.47`, `rand@0.10.5`, `rand_core@0.10.1`, `rand_pcg@0.10.3`, `regex-automata@0.4.19`, `regex-syntax@0.8.12`, `regex@1.13.2`, `reqwest@0.12.28`, `reqwest@0.13.5`, `rustc_version@0.4.1`, `rustls-pki-types@1.16.0`, `rustls-platform-verifier@0.7.1`, `rustversion@1.0.23`, `scopeguard@1.2.0`, `semver@1.0.28`, `serde-untagged@0.1.9`, `serde@1.0.230`, `serde_core@1.0.230`, `serde_derive@1.0.230`, `serde_derive_internals@0.29.1`, `serde_json@1.0.157`, `serde_repr@0.1.21`, `serde_spanned@1.1.3`, `serde_with@3.25.0`, `serde_with_macros@3.25.0`, `serialize-to-javascript-impl@0.1.2`, `serialize-to-javascript@0.1.2`, `servo_arc@0.5.0`, `sha2@0.11.3`, `shlex@2.0.1`, `siphasher@1.0.6`, `sirocco@0.4.3`, `smallvec@1.16.7`, `socket2@0.6.7`, `stable_deref_trait@1.2.1`, `string_cache@0.11.0`, `string_cache_codegen@0.11.2`, `syn@2.0.119`, `syn@3.0.12`, `tempfile@3.27.0`, `tendril@0.5.1`, `thiserror-impl@2.0.27`, `thiserror@2.0.27`, `time-core@0.1.9`, `time-macros@0.2.32`, `time@0.3.55`, `tokio-rustls@0.26.6`, `toml@1.2.3+spec-1.1.0`, `toml_datetime@1.1.3+spec-1.1.0`, `toml_parser@1.1.7+spec-1.1.0`, `toml_writer@1.2.0+spec-1.1.0`, `tray-icon@0.27.0`, `typed-path@0.13.0`, `typeid@1.0.3`, `typenum@1.20.1`, `unicode-segmentation@1.14.0`, `url@2.5.9`, `web-time@1.1.0`, `web_atoms@0.3.0`, `windows-collections@0.3.2`, `windows-core@0.62.2`, `windows-future@0.3.2`, `windows-implement@0.60.2`, `windows-interface@0.59.3`, `windows-link@0.101.0`, `windows-link@0.2.1`, `windows-numerics@0.3.1`, `windows-registry@0.101.0`, `windows-result@0.101.0`, `windows-result@0.4.1`, `windows-strings@0.101.0`, `windows-strings@0.5.1`, `windows-sys@0.101.0`, `windows-sys@0.59.0`, `windows-sys@0.61.2`, `windows-targets@0.52.6`, `windows-threading@0.2.1`, `windows-version@0.1.7`, `windows@0.62.2`, `windows_x86_64_msvc@0.52.6`

### MIT OR Zlib OR Apache-2.0 (2)

`miniz_oxide@0.8.9`, `miniz_oxide@0.9.1`

### MIT (56)

`bytes@1.12.2`, `cargo_metadata@0.23.1`, `cfb@0.14.0`, `cfg_aliases@0.2.2`, `darling@0.24.1`, `darling_core@0.24.1`, `darling_macro@0.24.1`, `derive_more-impl@2.1.1`, `derive_more@2.1.1`, `dom_query@0.30.1`, `embed-resource@3.0.12`, `http-body-util@0.1.5`, `http-body@1.1.0`, `hyper-util@0.1.22`, `hyper@1.13.1`, `ico@0.6.0`, `infer@0.22.0`, `minisign-verify@0.3.2`, `mio@1.2.6`, `new_debug_unreachable@1.0.6`, `open@5.4.5`, `phf@0.14.0`, `phf_codegen@0.14.0`, `phf_generator@0.14.0`, `phf_macros@0.14.0`, `phf_shared@0.14.0`, `plist@1.11.0`, `precomputed-hash@0.1.1`, `quick-xml@0.42.0`, `schemars@0.8.22`, `schemars_derive@0.8.22`, `simd-adler32@0.3.10`, `slab@0.4.12`, `strsim@0.11.1`, `synstructure@0.14.0`, `tauri-winres@0.3.7`, `tokio-util@0.7.20`, `tokio@1.55.1`, `tower-http@0.6.11`, `tower-layer@0.3.3`, `tower-service@0.3.3`, `tower@0.5.3`, `tracing-core@0.1.37`, `tracing@0.1.45`, `try-lock@0.2.5`, `urlpattern@0.6.0`, `vswhom-sys@0.1.3`, `vswhom@0.1.0`, `want@0.3.2`, `webview2-com-macros@0.8.1`, `webview2-com-sys@0.39.1`, `webview2-com@0.39.1`, `winnow@1.0.5`, `winreg@0.56.0`, `zip@9.10.1`, `zmij@1.0.23`

### MIT/Apache-2.0 (4)

`ident_case@1.0.1`, `json-patch@5.0.0`, `serde_urlencoded@0.7.1`, `version_check@0.9.5`

### MPL-2.0 (5)

`cssparser-macros@0.7.1`, `cssparser@0.38.0`, `dtoa-short@0.3.5`, `option-ext@0.2.0`, `selectors@0.41.0`

### Unicode-3.0 (18)

`icu_collections@2.4.0`, `icu_locale_core@2.4.0`, `icu_normalizer@2.4.0`, `icu_normalizer_data@2.4.0`, `icu_properties@2.4.0`, `icu_properties_data@2.4.0`, `icu_provider@2.4.0`, `litemap@0.8.3`, `potential_utf@0.1.6`, `tinystr@0.8.5`, `writeable@0.6.4`, `yoke-derive@0.8.4`, `yoke@0.8.4`, `zerofrom-derive@0.1.8`, `zerofrom@0.1.8`, `zerotrie@0.2.5`, `zerovec-derive@0.11.7`, `zerovec@0.11.9`

### Unlicense OR MIT (4)

`aho-corasick@1.1.5`, `byteorder@1.5.1`, `memchr@2.8.4`, `winapi-util@0.1.11`

### Unlicense/MIT (2)

`same-file@1.0.6`, `walkdir@2.5.1`

### Zlib OR Apache-2.0 OR MIT (1)

`tinyvec@1.13.3`

### Zlib (2)

`foldhash@0.2.0`, `zlib-rs@0.6.10`

## Cargo somente fora do filtro Windows x64 MSVC (164 pacotes)

### Apache-2.0 OR ISC OR MIT (1)

`rustls-native-certs@0.8.5`

### Apache-2.0 OR MIT (9)

`async-channel@2.5.0`, `concurrent-queue@2.5.0`, `event-listener-strategy@0.5.4`, `event-listener@5.4.2`, `libappindicator-sys@0.10.0`, `libappindicator@0.10.0`, `link-section@0.19.5`, `parking@2.2.1`, `simd_cesu8@1.2.1`

### Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT (5)

`linux-raw-sys@0.12.1`, `rustix@1.1.7`, `wasi@0.11.1+wasi-snapshot-preview1`, `wasip2@1.0.4+wasi-0.2.12`, `wit-bindgen@0.57.1`

### Apache-2.0 WITH LLVM-exception (1)

`target-lexicon@0.13.5`

### Apache-2.0 (1)

`gethostname@1.1.0`

### Apache-2.0/MIT (3)

`cesu8@1.1.0`, `dbus@0.9.12`, `libdbus-sys@0.2.7`

### BSD-3-Clause OR MIT OR Apache-2.0 (2)

`num_enum@0.7.7`, `num_enum_derive@0.7.7`

### CDLA-Permissive-2.0 (1)

`webpki-root-certs@1.0.12`

### ISC (1)

`libloading@0.9.1`

### MIT OR Apache-2.0 OR LGPL-2.1-or-later (2)

`r-efi@5.3.0`, `r-efi@7.2.0`

### MIT OR Apache-2.0 OR Zlib (1)

`xkeysym@0.2.1`

### MIT OR Apache-2.0 (67)

`android_system_properties@0.1.7`, `base64@0.21.7`, `bumpalo@3.20.4`, `cfg-expr@0.20.11`, `core-foundation-sys@0.8.7`, `core-foundation@0.10.1`, `core-graphics-types@0.2.0`, `core-graphics@0.25.0`, `embed_plist@1.2.2`, `errno@0.3.15`, `field-offset@0.3.8`, `futures-executor@0.3.34`, `jni-macros@0.22.5`, `jni-sys-macros@0.4.1`, `jni-sys@0.3.1`, `jni-sys@0.4.1`, `jni@0.22.5`, `js-sys@0.3.108`, `ndk-context@0.1.1`, `ndk-sys@0.6.0+11769913`, `ndk@0.9.0`, `openssl-probe@0.2.2`, `osakit@0.3.1`, `pkg-config@0.3.34`, `proc-macro-crate@3.5.0`, `rustls-platform-verifier-android@0.2.0`, `security-framework-sys@2.17.0`, `security-framework@3.7.0`, `simdutf8@0.1.5`, `swift-rs@1.0.9`, `system-configuration-sys@0.6.0`, `system-configuration@0.8.0`, `system-deps@7.0.8`, `system-deps@9.0.1`, `tao-macros@0.1.4`, `tar@0.4.47`, `thiserror-impl@1.0.69`, `thiserror@1.0.69`, `toml_edit@0.25.22+spec-1.1.0`, `wasm-bindgen-futures@0.4.81`, `wasm-bindgen-macro-support@0.2.131`, `wasm-bindgen-macro@0.2.131`, `wasm-bindgen-shared@0.2.131`, `wasm-bindgen@0.2.131`, `wasm-streams@0.5.0`, `web-sys@0.3.108`, `windows-link@0.100.0`, `windows-sys@0.45.0`, `windows-sys@0.52.0`, `windows-targets@0.42.2`, `windows_aarch64_gnullvm@0.42.2`, `windows_aarch64_gnullvm@0.52.6`, `windows_aarch64_msvc@0.42.2`, `windows_aarch64_msvc@0.52.6`, `windows_i686_gnu@0.42.2`, `windows_i686_gnu@0.52.6`, `windows_i686_gnullvm@0.52.6`, `windows_i686_msvc@0.42.2`, `windows_i686_msvc@0.52.6`, `windows_x86_64_gnu@0.42.2`, `windows_x86_64_gnu@0.52.6`, `windows_x86_64_gnullvm@0.42.2`, `windows_x86_64_gnullvm@0.52.6`, `windows_x86_64_msvc@0.42.2`, `x11rb-protocol@0.13.2`, `x11rb@0.13.2`, `xattr@1.7.0`

### MIT (46)

`atk-sys@0.19.0`, `atk@0.19.0`, `block2@0.6.2`, `cairo-rs@0.22.11`, `cairo-sys-rs@0.22.9`, `combine@4.6.10`, `dlopen2@0.8.2`, `dlopen2_derive@0.4.3`, `gdk-pixbuf-sys@0.22.9`, `gdk-pixbuf@0.22.11`, `gdk-sys@0.19.0`, `gdk@0.19.0`, `gdkwayland-sys@0.19.0`, `gdkx11-sys@0.19.0`, `gdkx11@0.19.0`, `gio-sys@0.22.11`, `gio@0.22.11`, `glib-macros@0.22.11`, `glib-sys@0.22.11`, `glib@0.22.11`, `gobject-sys@0.22.9`, `gtk-sys@0.19.0`, `gtk3-macros@0.19.0`, `gtk@0.19.0`, `is-docker@0.2.0`, `is-wsl@0.4.0`, `javascriptcore-rs-sys@2.1.0`, `javascriptcore-rs@2.1.0`, `libredox@0.1.25`, `memoffset@0.9.1`, `nix@0.32.0`, `objc2-encode@4.1.0`, `objc2-foundation@0.3.2`, `objc2@0.6.5`, `pango-sys@0.22.11`, `pango@0.22.9`, `redox_syscall@0.5.18`, `redox_users@0.5.3`, `schannel@0.1.31`, `soup3-sys@0.9.0`, `soup3@0.9.0`, `version-compare@0.2.2`, `webkit2gtk-sys@3.1.0`, `webkit2gtk@3.1.0`, `x11-dl@2.21.0`, `x11@2.21.0`

### MIT/Apache-2.0 (8)

`filetime@0.2.30`, `foreign-types-macros@0.2.4`, `foreign-types-shared@0.3.1`, `foreign-types@0.5.0`, `jni@0.21.1`, `winapi-i686-pc-windows-gnu@0.4.0`, `winapi-x86_64-pc-windows-gnu@0.4.0`, `winapi@0.3.9`

### Zlib OR Apache-2.0 OR MIT (16)

`dispatch2@0.3.1`, `objc2-app-kit@0.3.2`, `objc2-cloud-kit@0.3.2`, `objc2-core-data@0.3.2`, `objc2-core-foundation@0.3.2`, `objc2-core-graphics@0.3.2`, `objc2-core-image@0.3.2`, `objc2-core-location@0.3.2`, `objc2-core-text@0.3.2`, `objc2-exception-helper@0.1.1`, `objc2-io-surface@0.3.2`, `objc2-osa-kit@0.3.2`, `objc2-quartz-core@0.3.2`, `objc2-ui-kit@0.3.2`, `objc2-user-notifications@0.3.2`, `objc2-web-kit@0.3.2`
