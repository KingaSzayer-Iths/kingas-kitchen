# upload-recipe-image – lokal implementation 3D.1B

Funktionen tar emot en redan lokalt optimerad statisk WebP som rå begärandekropp. Den verifierar användarens identitet via Supabase Auth och kontrollerar administratörs-ID innan kroppsläsning eller WASM-initiering. Storleken begränsas till 1 000 000 byte också när `Content-Length` saknas. RIFF-struktur, dimensioner, animation och metadata kontrolleras före fullständig avkodning. Samma godkända byte lagras under `recipe-images/recipes/<uuid>.webp` med `x-upsert: false`. Receptets sparning hanteras separat av befintligt RPC-flöde i ett senare paket.

En lyckad begäran returnerar `ok`, `path`, `imageUrl`, `width`, `height` och `size`. Fel har fasta svenska meddelanden och koder. Vid osäker uppladdning sker ingen automatisk omkörning eller radering. Funktionens publika HTTP-gränssnitt accepterar endast POST och godkänd CORS-preflight. Den tar aldrig emot en användarvald Storage-sökväg, URL eller bucket.

## Serverkonfiguration för senare separat godkännande

- `SUPABASE_URL`: verifierad projekt-URL. I den hanterade miljön ska den även bilda den korrekta publika bild-URL:n.
- `SUPABASE_PUBLISHABLE_KEYS` (standardnyckeln), alternativt `SUPABASE_ANON_KEY`.
- `SUPABASE_SECRET_KEYS` (standardnyckeln), alternativt `SUPABASE_SERVICE_ROLE_KEY`. Den privilegierade nyckeln stannar i servermiljön och används enbart för den fasta uppladdningsoperationen. Den får aldrig delas med webbläsaren.
- `RECIPE_IMAGE_ADMIN_USER_ID`: separat registrerad administrationsidentitet, samma identifierare som används av den godkända receptbehörigheten.
- `RECIPE_IMAGE_ALLOWED_ORIGINS`: kommaseparerade exakta godkända frontend-origin. Ingen wildcard eller dynamisk tillit till inkommande host-header.

Auth verifieras med `/auth/v1/user` och användarens JWT samt den publika API-nyckeln. En separat begäran till Storage använder servernyckeln, utan användarens JWT. Den lokala verifieringen använder syntetiska legacy-JWT-nycklar. Produktionsgatewayns faktiska JWT- och API-nyckelkonfiguration ska granskas före publicering. Inga nycklar eller faktiska administrations-ID:n lagras i dessa filer.

## Låst bildavkodare

- `@imagemagick/magick-wasm@0.0.47` (Apache-2.0), ImageMagick 7.1.2-37 och libwebp 1.6.0. Ingen extern npm-runtimeberoendekedja. Paketet innehåller flera kompilerade bibliotek och deras licenser.
- npm-integritet `sha512-RaFsyqRNx2o6RfLEVdYLoj9HbEG3vO0boZjQoVPBvk4O8rQPjXzeh54ttLDW8RfTj9WGYshtCccs0D+khPsYGQ==`.
- `dist/index.js` SHA-256 `fb1e8bf6e29d0abc5ef2a8c2f48375c7ccbba28aab5b023fdea10e972be04688`.
- `dist/x86/magick.wasm` SHA-256 `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157`.

Förbered artefakterna i en isolerad temporär katalog med exakt npm-version, separat cache och `--ignore-scripts`. Kopiera den verifierade `dist/index.js` till `vendor/magick.js`, `dist/index.d.ts` till `vendor/magick.d.ts` och `dist/x86/magick.wasm` till `vendor/magick.wasm` i den lokala funktionskatalogen inför test eller framtida paketering. Bevara paketets LICENSE och NOTICE tillsammans med den distribuerade artefakten. `vendor/` är ignorerad i Git. Ingen ändring av applikationens paketmanifest behövs.

Inför 3D.1D granskades den faktiska funktionspaketeringen med WASM som statisk fil, vald CLI-version, JWT-verifiering och den hanterade Edge Runtime-tjänstens resursgränser. Lokal testning i Edge Runtime v1.82.0 verifierade den valda binären i användarworkers med 256 MB och 2 sekunders CPU-gräns, utan en mätning av förvaltad produktion. Produktionsinstallation och funktionella kontroller redovisas nedan.

## Verifierade källfiler

| Fil | SHA-256 |
| --- | --- |
| `index.ts` | `b8adf7e1992c9abe77c48eca801c841cf7d616bdbe6eedc96921fde7ec029685` |
| `handler.ts` | `ee2c3355068688349b06d065ea3f5a549802a8a6cfbe1be40b58707d5648e2d1` |
| `webp.ts` | `edd988ec723c6267b59255f81e4debb114c5e0bd2dcc95940f1166391500c056` |
| `decoder.ts` | `f3244233936c86c6c89858768e3c4c614442ada34c23ce4e6eaeb2562b5f95ee` |
| `recipe-images-policies.sql` | `138fbed25707a49dc4ef78d271a0ff1ebc72ab1eae2095579aaca45458ccadcc` |

## Säkerhetsgranskning inför 3D.1D

Granskning den 26 december 2026:

| Komponent | Bedömning för den lokala implementationen |
| --- | --- |
| Magick WASM 0.0.47 | Senaste identifierade stabila release den 9 december. Ingen publicerad advisory i paketets eget GitHub-repo vid granskningen; avsaknad av egna advisories är ingen säkerhetsgaranti. |
| ImageMagick 7.1.2-37 | 7.1.2-38 har därefter publicerats med säkerhetsrättningar, bland annat för andra bildavkodare (MVG/MSVG, VICAR/HDR och FITS). Den här funktionen avvisar alla andra format före avkodning och väljer uttryckligen WebP-decodern. Uppdaterad WASM-version och relevanta advisories måste granskas före produktion. |
| libwebp 1.6.0 | Innehåller rättningen för CVE-2023-4863 som infördes i 1.3.2. En senare offentlig rapport kring Mux API (Chromium issue 485104277) gäller manipulerad data till `WebPMuxPushFrame`/`WebPMuxSetImage`; rapportens slutliga status kunde inte fastställas. ImageMagicks läskod använder `WebPDecode` och `WebPMuxCreate` med `copy_data=0`. Denna funktion utför ingen mux-skrivning/omkodning och avvisar obekanta chunkar, metadata, animation och för stora nyttolaster. Bekräfta säkerhetsstatus för den faktiska läsvägen inför produktion. |
| PNG 1.6.59, zlib 1.4.0 | 1.6.59 rättar GHSA-qvg3-h654-xq3j och zlib 1.4 innehåller aktuella rättningar enligt upstreams release. PNG, gzip och andra bildformat får inte passera formatgränsen. |
| Little CMS 2.20 | ICC-profiler avvisas innan bildavkodningen och återstående profiler avvisas efter avkodningen. |

Övriga versionsangivelser i leveransens NOTICE: aom 3.15.3, brotli 1.2.1, bzip2 1.0.8, de265 1.1.3, exr 3.5.5, ffi 3.8.3, freetype 2.15.0, glib 2.64.3, heif 1.23.7, highway 1.4.0, imath 3.2.3, jpeg-turbo 3.2.1, jpeg-xl 0.13.0, lqr 0.4.2, openjpeg 2.5.4, openjph 0.33.0, raw 0.22.3, tiff 4.7.2, xml 2.15.4 och zstd 1.6.0. Många är andra formatdelägare eller allmänna stödkomponenter. Granskningen är inriktad på den nåbara WebP-läsvägen och formatgränsen; den utgör inte en fullständig sårbarhetsanalys av alla inbyggda bibliotek. Uppdatera säkerhetsgranskningen mot aktuell versionslista före produktionsgodkännande.

Kompletterande källgranskning av libwebp 1.6.0 visar att `ChunkVerifyAndAssign` validerar chunkens längd mot RIFF och indata innan `ChunkAssignData`. Trots `copy_data=0` kopieras internt VP8X och ANIM. Vår parser tillåter enbart en VP8X med exakt 10 byte och blockerar ANIM. Den rapporterade Mux-skrivvägen nås inte av vår uttryckliga WebP-avkodning, men den gemensamma kopieringsfunktionen kan alltså nås med den fasta, kontrollerade VP8X-längden. Rapportens slutliga upstream-status är fortfarande oklar. Bedömningen är att den beskrivna skrivvägen inte är tillämplig inom verifierade indata- och kodgränser. Källor: [muxread.c](https://raw.githubusercontent.com/webmproject/libwebp/v1.6.0/src/mux/muxread.c), [muxinternal.c](https://raw.githubusercontent.com/webmproject/libwebp/v1.6.0/src/mux/muxinternal.c).

Referenser: [Magick WASM release](https://github.com/dlemstra/magick-wasm/releases/tag/0.0.47), [ImageMagick advisories](https://github.com/ImageMagick/ImageMagick/security/advisories), [WebP-läsimplementation](https://github.com/ImageMagick/ImageMagick/blob/7.1.2-37/coders/webp.c), [libwebp NEWS](https://github.com/webmproject/libwebp/blob/main/NEWS), [Chromium issue 485104277](https://issues.chromium.org/issues/485104277), [libpng advisory](https://github.com/pnggroup/libpng/security/advisories/GHSA-qvg3-h654-xq3j), [zlib releases](https://github.com/madler/zlib/releases).

## Storage och fortsatt säkerhetsarbete

Använd [policyunderlaget](../../storage/recipe-images-policies.sql) efter att den nya, tomma publika bucketen skapats via det officiella Storage API:t med filstorleksgräns 1 000 000 byte och MIME-typ `image/webp`. Restriktiva regler för `anon` och `authenticated` hindrar direkt skrivning även om andra tillåtande policyer finns. Ingen signerad uppladdningslänk skapas av funktionen. Publicering med en ny bucket och utan tidigare utfärdade signerade länkar ska verifieras; befintliga signerade uppladdningslänkar kan fortsätta fungera till utgångstid. Servernyckeln kringgår RLS och får därför endast användas i kodvägar med verifierad identitet, fast bucket, servergenererad sökväg och spärrad överskrivning.

Produktionsinstallation, bredare serverbehörigheter, eventuell rate limiting i produktionsgatewayn och den samtidighetssäkra raderingsmekanismen i 3D.4 kräver separat granskning. Se [lokala regressionsresultat](../../../tests/storage/upload-verification/README.md).

## 3D.1D – lokal slutpaketering

Det slutliga ESZIP-paketet, inklusive de båda licensfilerna, verifierades med Edge Runtime v1.84.1. Storlek 16 342 152 byte. Uppackning gav byteidentiska JS-, WASM-, LICENSE- och NOTICE-filer och ett riktat anropstest av själva paketet gav `KINGAS_ESZIP_SMOKE_OK`. CLI 3.8.0 validerade konfigurationen lokalt. Inför produktion återskapades paketet byteidentiskt och ett modernt nyckeltest utan legacy-nycklar gav `KINGAS_MODERN_KEYS_SMOKE_OK`.

Den 27 december 2026 installerades funktionen efter separat godkännande och godkänd SQL89–91. Funktionen är ACTIVE, version 1, med `verify_jwt=true`. CLI paketerade den verifierade källan med Edge Runtime v1.83.0. Produktionens fyra negativa verifieringsfall och fyra CORS-preflight-anrop godkändes, SQL91 bekräftade därefter noll lagrade objekt och PAT-token återkallades. Positiv produktionsuppladdning av en syntetisk 122-byte WebP, offentlig byteidentisk hämtning, administratörslistning och spärrad anonym listning godkändes. SQL92 verifierade även aktiv RLS för en simulerad autentiserad obehörig identitet. Testobjektet avvecklades med exakt ett officiellt Storage-borttagningsanrop. Slutlig SQL91 10/10 och SQL88 13/13 bekräftar noll objekt och bevarad receptintegritet. Se [installationsrapporten](../../storage/recipe-images-installation.md) för detaljer, exakta versioner, kontrollsummor, verifieringsbegränsningar och återgångsplan.
