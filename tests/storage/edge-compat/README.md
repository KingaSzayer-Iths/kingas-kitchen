# Lokal kompatibilitetsverifiering – 3D.1A

Test genomfört den 26 december 2026. Detta är ett isolerat testunderlag för WebP-avkodning, med syntetiska bilder och utan produktionsanslutning. Slutkörningen gav 19/19 godkända fall.

## Verifierade versioner

- `supabase/edge-runtime:v1.82.0`, Linux AMD64, manifest-digest `sha256:fbb04a1cd39e603ea1fd9da2277dd5ce45368ee069ded446a9e6601ee955ee22`.
- `@imagemagick/magick-wasm@0.0.47`, paketets Apache-2.0-licens, ImageMagick 7.1.2-37 och libwebp 1.6.0 enligt leveransens releaseinformation och NOTICE. Paketet har inga externa npm-runtimeberoenden, men innehåller flera kompilerade bibliotek vars licenser och säkerhetsuppdateringar också måste följas.
- npm-integritet `sha512-RaFsyqRNx2o6RfLEVdYLoj9HbEG3vO0boZjQoVPBvk4O8rQPjXzeh54ttLDW8RfTj9WGYshtCccs0D+khPsYGQ==`.
- `dist/index.js` SHA-256 `fb1e8bf6e29d0abc5ef2a8c2f48375c7ccbba28aab5b023fdea10e972be04688`.
- `dist/x86/magick.wasm` SHA-256 `c4a8388424d5cd4989918ac953bb977d6c7ddccc1a76ad2a95fe3eeda86c0157` (15 647 232 byte).

## Återanvändning efter separat godkännande

1. Inventera Docker-resurser. Hämta den specifika officiella avbildningen efter identitetskontroll och installera den exakta npm-versionen med separat cache i en ny temporär katalog, med installationsskript avstängda. Bevara befintliga projekt och taggreferenser.
2. Kopiera `make-fixtures.mjs` till den temporära katalogen och kör skriptet med Node.js. Det genererar syntetiska bilder och referensfingeravtryck genom fullständig lokal avkodning, inklusive verklig animation och EXIF/XMP-profiler. Jämför manifestet med `fixture-manifest.json` när samma binärversion används.
3. Skapa `service/main/index.ts` och `service/worker/index.ts` från `main.ts` respektive `worker.ts`. Kopiera `dist/index.js` till `service/worker/magick.js` och `dist/x86/magick.wasm` till `service/worker/magick.wasm`. Kopiera den genererade fixturkatalogen till `service/fixtures`.
4. Skapa en egen Edge Runtime-container med `--pull=never --network none --memory 1024m --cpus 2 --security-opt no-new-privileges`. Använd inga värdmonteringar eller publicerade portar. Kopiera servicekatalogen till `/service` före start. Avbildningens kommando är `start --main-service /service/main -p 9000`; porten används endast på containerns loopback.
5. Följ containerns logg till `FINAL`. Verifiera alla individuella fall, resultatmarkören, oförändrad isolering och Docker-inventering. Spara resultaten innan exakt det identifierade tillfälliga testet avvecklas.

Testkällorna är byteidentiska kopior av den slutliga körningen. `results.json` innehåller samtliga 19 slutliga resultat, grupperade från runtime-loggen. Genererade bilder, npm-cache och tredjepartsbinärer sparas inte i Git. De kan återskapas från den registrerade versionen och fixturgeneratorn.

## Resultat och begränsningar

Fem giltiga statiska WebP-bilder avkodades och fullständiga RGBA-pixlarnas SHA-256 matchade referensavkodningen i Node.js. Fjorton negativa fall avvisades. Storlek, dimensioner, animation, EXIF/XMP och RIFF-struktur kontrollerades före avkodning; den manipulerade komprimerade bitströmmen avvisades av avkodaren. Fixturerna för dimensioner, metadata och animation hade först avkodats i referensmiljön.

Användarworkers konfigurerades med 256 MB minne och 2 000 ms mjuk och hård CPU-gräns. Längsta observerade avkodning inklusive fullständig pixelutläsning var cirka 226 ms, längsta totalanrop cirka 472 ms och högsta observerade summa av JS-heap och externa minnesallokeringar vid avkodning 85,65 MiB. Detta är lokala tids- och minnesprov, inte mätningar av exakt CPU-tid, högsta RSS eller produktionsplattformens verkliga belastning. Ingen worker överskred gränserna i slutkörningen.

Avveckling verifierad med `KINGAS_EDGE_COMPAT_CLEANUP_OK`. Testcontainern, den oanvända avbildningen och temporär installation/cache togs bort. De ursprungliga 30 containrarna, 12 avbildningarna, 33 volymerna och 8 nätverken bevarades med exakt resursidentitet. Vid automatiserad verifiering i PowerShell 5.1 ska resultatet från `ConvertFrom-Json` tilldelas direkt före räkning av JSON-topparrayen; en yttre arrayomslutning kring pipelinen kan ge antal 1 i stället för 19.

ImageMagicks interna listlängdsgräns på 1 och areagräns på exakt 2 560 000 gav fel även för giltiga bilder. Listlängd 2 och area 2 560 001 fungerade med strikt yttre kontroll av en statisk bild och högst 1 600 pixlar per sida. Ingen säkerhetsgräns för accepterat bildinnehåll utökades. Diskcache var spärrad och bibliotekets minnesgräns 96 MiB. En tidigare transportavvikelse korrigerades genom att behålla workersvarens headers och använda identitetskodning.

Den faktiska serverfunktionen ska bland annat begränsa inkommande dataström till 1 MB före fullständig inläsning, autentisera innan kostsam behandling, verifiera MIME-typ och ha fasta felkoder utan interna detaljer. Denna kompatibilitetsharness har ingen sådan produktionsfunktion. Kontroll av produktionspaketering, uppdaterade säkerhetsråd och effektiv behörighetsmatris återstår. ImageMagick 7.1.2-38 har publicerats efter den testade WASM-versionens underliggande 7.1.2-37. Säkerhetsråd för inbyggda codecs måste granskas före produktionsval; inga andra bildformat får skickas till avkodaren.

Källor: [Magick WASM 0.0.47](https://github.com/dlemstra/magick-wasm/releases/tag/0.0.47), [ImageMagick – säkerhetsmeddelanden](https://github.com/ImageMagick/ImageMagick/security/advisories), [Supabase – Edge Functions limits](https://supabase.com/docs/guides/functions/limits).
