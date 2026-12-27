# 3D.1D – installationsunderlag för separat godkännande

Status den 27 december 2026: hela 3D.1 är praktiskt genomförd och godkänd, inklusive lokal paketering, produktionsinstallation, negativ och positiv produktionsverifiering, avgränsad fysisk borttagning och slutlig integritetskontroll. Den lokala Git-checkpointen inväntar separat godkännande.

## 1. Skrivskyddad förkontroll

Kör [recipe-images-preflight.sql](recipe-images-preflight.sql) i rätt projekts SQL Editor. Förväntade värden:

- PostgreSQL 17.12 enligt tidigare SQL79, `read_only=true`, två Storage-tabeller med RLS.
- Noll mål-buckets, målobjekt, konflikter med de åtta policynamnen och befintliga policyreferenser till `recipe-images`.
- Två adminpolicyer, tre RPC-funktioner, fem identitetskällor, exakt en gemensam identitet som matchar den lokala adminreferensen och en aktiv Auth-användare.
- API-rollerna saknar superuser, BYPASSRLS och möjlighet att växla till service_role/postgres. Service_role har BYPASSRLS. Authenticated har tabellens SELECT-behörighet och inga klient-grant options för Storage-tabellerna. Övriga befintliga policyer och behörigheter granskas mot resultatraderna; alla befintliga policyfingeravtryck sparas som referens.

I Dashboard kontrolleras även Storage Settings (global gräns minst 1 MB och ledig kvot), Data API (inga Storage/Auth-scheman exponerade), Auth JWT Signing Keys, tillgängliga API-nyckeltyper och Edge Functions. `upload-recipe-image` och de två egna `RECIPE_IMAGE_*`-hemligheterna ska saknas före nyinstallation. Inga nyckelvärden, JWT eller administratörs-ID ska delas i chatten. Kontrollera även att ingen äldre bucket eller tidigare signerad uppladdningslänk finns för målsökvägen. Om historiken är oklar krävs separat granskning.

## 2. Verifierat paketeringsunderlag

- Exakt källfiler och SHA-256 finns i [funktionsdokumentationen](../functions/upload-recipe-image/README.md).
- Supabase CLI 3.8.0 installerades enbart temporärt med npm `--ignore-scripts`. `--version`, `functions deploy --help` och lokal `config validate` verifierades. Den aktuella CLI-versionen använder Docker som standard och har `--use-api` som alternativ; flaggan `--use-docker` finns inte i dess hjälp. Den äldre dokumenterade flaggan ska därmed inte användas med 3.8.0.
- Edge Runtime v1.84.1 Linux AMD64, image ID `sha256:ef80da64df184e96668d96b89b3ad6c70bae49b2f162bd7d24177fb662e0f093`, manifest `sha256:a2aaa904f7e51b98b5167dc7a5e7e07b60f19097fc35dfa817bced48d7a8da35`. Denna release innehåller en V8-säkerhetsuppdatering. Den hanterade tjänstens faktiska runtimeversion är inte lokalt verifierad.
- Använd en separat temporär arbetskatalog med `supabase/functions/upload-recipe-image/`, fyra verifierade TS-filer och `vendor/` enligt funktions-README. Lägg `recipe-images-config.toml.example` som `supabase/config.toml` i den katalogen. Ingen `.env.local` eller övriga projektfiler behövs. Kontrollera npm-integritet och kontrollsummor för JS/WASM före kopiering. Kopiera LICENSE och NOTICE tillsammans med WASM.
- Slutpaket ESZIP med SHA-256-checksumma: 16 342 152 byte, SHA-256 `4ab2c506015f1b3966051e73fcbcd725db2b7d611424dbf8bd20a466f50f25a8`. Direkt lokal paketering och uppackning med Edge Runtime lyckades. JS, WASM, LICENSE och NOTICE var byteidentiska efter uppackning. LICENSE SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`, NOTICE `4f7c50cb112f291af221ec162181e10965aa958f72cac589100de880a7ab44da`.
- `KINGAS_ESZIP_INTEGRITY_OK` och `KINGAS_ESZIP_SMOKE_OK`: själva ESZIP-paketet kördes i en isolerad worker utan tillgång till originalkällorna, med syntetisk Auth och Storage. Oautentiserat anrop gav 401, giltig 64×64 VP8L avkodades och exakt samma byte skickades en gång till den fasta syntetiska Storage-rutten. Workergränser 256 MB och 2 s CPU. Det tidigare fullständiga 78/78-resultatet återanvänds.
- `config validate --workdir <temporär arbetskatalog>` gav `valid=true`, `complete=true`, noll fel och noll varningar. Detta bevisar lokal konfigurationskompatibilitet; CLI:s faktiska fjärrdeploy är ännu inte utförd.
- Samtliga fem isolerade paketeringscontainrar, nyhämtad oanvänd avbildning och temporär installation/cache avvecklades. Exakt ursprunglig inventering bevarad (30 containrar, 12 avbildningar, 33 volymer, 8 nätverk).

Reproducerbart direkt bundlingskommando i den nätverksisolerade testcontainern med staged källor under `/stage`:

```text
bundle --entrypoint /stage/supabase/functions/upload-recipe-image/index.ts --static /stage/supabase/functions/upload-recipe-image/vendor/magick.wasm --static /stage/supabase/functions/upload-recipe-image/vendor/LICENSE --static /stage/supabase/functions/upload-recipe-image/vendor/NOTICE --output /stage/final.eszip --checksum sha256 --timeout 120
```

Verifiera det nya paketets storlek och de uppackade filernas SHA-256. ESZIP-fingeravtrycket avser just den registrerade byggningen; eventuell annan paketeringsmetadata ska granskas genom bytejämförelse av de låsta artefakterna och kontroll av faktiskt deployunderlag.

Free omfattar 1 GB Storage, 500 000 funktionsanrop, 5 GB utgående trafik samt 5 GB cachelagrad utgående trafik enligt den aktuella prislistan. Funktionen ryms inom gränsen 20 MB för lokal CLI-paketering (under 16,35 MB). Serverpaketering har en gräns på 5 MB och stöder inte statiska WASM-filer. Den lokalt verifierade workergränsen motsvarar publicerade 256 MB och 2 s CPU; Free har 150 s workerlivslängd. Lokal prestanda är inte en produktionsmätning. Ingen abonnemangsändring behövs för den planerade funktionaliteten så länge projektet håller sig inom kvoterna. Källor: [Funktionsgränser](https://supabase.com/docs/guides/functions/limits), [WASM](https://supabase.com/docs/guides/functions/wasm), [Prislista](https://supabase.com/pricing).

## 3. Installationsordning efter separat godkännande

1. Verifiera förkontrollens utfall, aktuell version/säkerhetsstatus, rätt projekt och att förutsättningarna fortfarande gäller. Återskapa det verifierade temporära paketet, med exakt CLI 3.8.0 och låst Magick WASM 0.0.47. Använd inga installationsskript eller globala installationer. Ingen rutinändring i Auth-nycklar, Data API, receptstruktur eller receptdata.
2. Skapa `recipe-images` genom Storage API eller Dashboard: ID och namn exakt `recipe-images`, publik, max 1 000 000 byte (kontrollera faktiskt bytevärde), tillåt endast `image/webp`. Inga objekt eller signerade uppladdningslänkar skapas. Den testade policyfilen kräver befintlig korrekt bucket. Denna ordning förutsätter att förkontrollen bekräftar att inga befintliga policyer tillåter API-klienter att skapa objekt eller signerade uppladdningslänkar i den nya bucketen under installationsintervallet. Vid oklar eller bred tillåtande policy måste en separat granskad policy-före-bucket-variant förberedas innan skapandet.
3. Installera [recipe-images-policies.sql](recipe-images-policies.sql) i en enda transaktion. Skicka det verifierade admin-ID:t som psql-variabel `recipe_image_admin_id` om en redan godkänd psql-anslutning används. För SQL Editor ersätts exakt de två förekomsterna av `:'recipe_image_admin_id'` med en SQL-citerad UUID hämtad från den lokala adminreferensen, efter kontroll av UUID-format och historiskt verifierad identitet. Kontrollera att två ersättningar görs och att övriga byte i mallen är bevarade. Kopiera direkt lokalt till SQL Editor utan att visa det resulterande SQL-innehållet i chatten. SQL Editor stöder inte psql-variabelsyntax. Inga andra policyer ändras.
4. Kör [recipe-images-postflight.sql](recipe-images-postflight.sql). Förväntat: `bucket_ok=true`, `target_object_count=0`, RLS på båda tabellerna, åtta policyer (sju restriktiva, en tillåtande), en gemensam adminidentitet med två förekomster och matchande fingerprint. Granska alla åtta maskerade uttryck mot den testade SQL-filen. Jämför övriga policyers namn, roller, kommando, permissivitet och fingeravtryck med förkontrollen. Public URL ger publik läsning av en känd bildsökväg, admin har listbehörighet, klienternas direkta INSERT/UPDATE/DELETE samt signerade uppladdningar spärras. Ingen fysisk klientradering tillåts.
5. Registrera i Dashboard endast `RECIPE_IMAGE_ADMIN_USER_ID` (samma verifierade UUID) och `RECIPE_IMAGE_ALLOWED_ORIGINS` (`http://localhost:5173,http://127.0.0.1:5173` om båda används). Plattformens automatiska `SUPABASE_URL`, publishable/secret-dictionary med `default`, eller legacy-nycklar används serverinternt. Ändra inte globala nycklar. Inga servernycklar förs till klientmiljön.
6. Först efter godkända föregående steg: använd den temporära CLI-installationen, verifiera explicit projekt-ref och en avgränsad åtkomstmekanism. Exakt commandstruktur för verifierad CLI-version: `supabase functions deploy upload-recipe-image --remote=<verifierat-projekt-ref> --workdir <temporär-arbetskatalog>`. Behåll `verify_jwt=true` i den verifierade configfilen. Använd inte `--use-api`, `--prune`, `--no-verify-jwt` eller deploy utan funktionsnamn. CLI 3.8.0:s hjälputskrift anger stöd för begränsad åtkomst med `edge_functions_write` och vid behov läsbehörigheter. Autentiseringsmetod och projekt-ref kontrolleras i det separata installationsgodkännandet; inga tokens lämnas i historik, loggar eller repo.
7. Verifiera att precis den nya funktionen finns och att JWT-verifiering är aktiverad. Kontrollera godkänd CORS-preflight och avvisning av anonym/ogiltig autentisering, fel metod och en avgränsad autentiserad ogiltig nyttolast utan Storage-skrivning. Kontrollera noll objekt och oförändrade övriga resurser med postflight. Ett positivt produktionsuppladdningsprov kräver separat godkännande med syntetisk bild. Vid osäkerhet stoppas flödet; ingen automatisk omkörning.

Aktuell officiell Auth-dokumentation anger att `verify_jwt` stöder både HS256 och asymmetriska användar-JWT. Funktionens egen Auth-kontroll måste dessutom alltid verifiera riktig användar-JWT och exakt admin-ID; API-nyckel ensam räcker aldrig. Faktisk produktionsgateway och nyckeltyp kontrolleras före installation. [Authorization headers](https://supabase.com/docs/guides/functions/auth-headers).

## 4. Säker återgång

- Vid fel före bucket/policy-installation: stoppa och bevara kontrollresultat.
- Fel i SQL-policytransaktionen rullar tillbaka samtliga åtta policyer. Kontrollera faktiskt resultat före beslut om nästa åtgärd.
- Vid misslyckad eller osäker funktionsinstallation: kontrollera exakt funktionens existens och version. Efter separat godkännande avvecklas endast den nya funktionen och de två nyregistrerade hemligheterna, när deras identitet och frånvaro av tidigare användning har bekräftats.
- Behåll skyddspolicyerna tills funktionen är borta och eventuell ny bucket är verifierat tom. Radera aldrig objekt med osäkert sparresultat eller oklar referensstatus. Bucket får endast tas bort via officiell Storage-hantering om noll objekt är verifierat; därefter kan de exakt åtta nyinstallerade policyerna tas bort i en enda separat godkänd transaktion. Ingen direkt SQL-radering av Storage-objekt, ingen generell policy- eller bucket-rensning.
- Jämför slutlig Storage-policyinventering, roller, Auth- och bucketkonfiguration mot förkontrollen. Befintliga recept, importerade/lokala bilder och andra Storage-resurser bevaras. En negativ eller utebliven verifiering innebär stopp och separat granskning.

## 5. Genomförd produktionsinstallation den 27 december 2026

| Moment | Verifierat resultat |
| --- | --- |
| SQL89 | 20/20 sammanfattningskontroller, två Storage-tabeller, fyra roller, 48 behörighetsposter, noll grant options och inga befintliga Storage-policyer eller bucketar. Admin-ID matchade referensen och användaren var aktiv. |
| Dashboard | Global gräns 50 MB, Free, lagring 0/1 GB före installation, ES256 aktiv, moderna defaultnycklar tillgängliga och inga befintliga funktioner eller egna hemligheter. Data API exponerar public och graphql_public. |
| Modernt lokalt nyckeltest | `KINGAS_MODERN_KEYS_SMOKE_OK`, syntetisk ES256-JWT, moderna nyckelvariabler utan legacy, obehöriga anrop avvisade och giltig syntetisk VP8L skickad byteidentiskt till den isolerade testmottagaren. [Testkälla](../../tests/storage/bundle-modern-smoke-main.ts). |
| Lokal återpaketering | 16 342 152 byte och exakt tidigare ESZIP SHA-256. `KINGAS_ESZIP_INTEGRITY_OK`, binär- och licensfiler matchade. |
| SQL90A och bucketkorrigering | Dashboard registrerade 1 MB som 1 048 576 byte. Första SQL90 stannade före policyinstallation. SQL90A identifierade endast denna avvikelse och noll policyer/objekt. SDK 2.120.0 `getBucket` före och efter och exakt ett officiellt `updateBucket`-anrop med 1 000 000 byte korrigerade gränsen. Public, MIME och all övrig returnerad metadata (förutom ändringstid) bevarades. `KINGAS_BUCKET_LIMIT_CORRECTION_OK` och `KINGAS_BUCKET_LIMIT_FINAL_OK`. |
| SQL90–91 | SQL90 kördes framgångsrikt, åtta policyer installerades tillsammans. SQL91 godkänd 10/10, sju restriktiva och en tillåtande policy, rätt adminreferens, noll andra policyer, noll objekt. |
| Secrets | `RECIPE_IMAGE_ADMIN_USER_ID` och `RECIPE_IMAGE_ALLOWED_ORIGINS` registrerade, inga hemlighetsvärden dokumenterade. |
| CLI | CLI 3.8.0, `KINGAS_UPLOAD_FUNCTION_CLI_OK`, oförändrade verifierade käll- och binärartefakter före och efter. Exakt en aktiv funktion, `upload-recipe-image`, version 1. |
| Produktionsverifiering | JWT-verifiering aktiv, båda Custom secrets finns kvar, fyra avvisningsfall gav HTTP 401, 401, 405 och 422. Samtliga fyra CORS-preflight-anrop gav HTTP 204. `KINGAS_UPLOAD_FUNCTION_NEGATIVE_TESTS_OK`. |
| Slutlig SQL91 | 10/10, korrekt bucketkonfiguration, åtta policydefinitioner, matchande adminidentitet, noll övriga policyer och noll objekt. |
| Åtkomsttoken | Den kortlivade projektavgränsade PAT-token återkallades efter installationen. |
| Lokal avveckling | `KINGAS_STORAGE_INSTALL_LOCAL_CLEANUP_OK`. Tre isolerade testcontainrar avvecklades tidigare; båda nytillkomna oanvända avbildningar samt CLI:s temporära volym och nätverk togs bort efter identitets- och användningskontroller. Temporär installationskatalog, däribland tillfällig SQL90-kopia och npm-cache, samt tom CLI-cachefil avvecklade. Ursprungliga 30 containrar, 12 avbildningar, 33 volymer och 8 nätverk verifierade med exakt samma identiteter. |

CLI hämtade den officiella lokala bundler-avbildningen `public.ecr.aws/supabase/edge-runtime:v1.83.0`, image ID `sha256:9de833768c19895ebfc29df2a58f4c74f2dd3e2dea3b55bd81de9a49422ac555`, digest `sha256:d32ddd1cc4e9f050997e31093c3708536a21b697594824fc3a10d2e715fd829b`. Den tidigare direktverifierade ESZIP-byggningen använde v1.84.1. CLI paketerade den verifierade källan lokalt igen vid deploy; det uppladdade paketets byteidentitet och den hanterade tjänstens faktiska runtimeversion har inte verifierats separat. Produktionsavvisningsfallen visar faktisk kompatibilitet med gateway, Auth och CORS. Den godkända positiva WebP-vägen i produktionen återstår.

Vid framtida bucketkonfiguration ska numeriska bytevärden i officiellt Storage API/SDK användas när Dashboardens enhetsomräkning inte ger exakt gräns. Läs metadata före och efter, bevara samtliga övriga inställningar, utför ett enda updateBucket-anrop och avbryt vid osäkert resultat. Modern servernyckel levererades dolt via standardinmatning till en separat Node-process, utan nyckel i argument, fil eller miljövariabel. Ingen ändring av Storage-tabellernas data via SQL behövdes.

### Då planerad funktionell produktionsverifiering

- Positiv, separat godkänd uppladdning av en syntetisk statisk WebP genom den installerade funktionen, kontroll av servergenererad sökväg, bildstorlek och byteintegritet samt publik hämtning.
- Faktisk RLS-baserad liståtkomst för administratören och spärrad liståtkomst för obehörig identitet med det syntetiska objektet som verifierad målradsreferens. SQL89 bekräftade tabellens SELECT-rättighet; SQL91 bekräftar policydefinitionerna. Den hittills tomma bucketen ger ingen faktisk positiv listträff.
- Avgränsad hantering av det syntetiska objektet efter separat godkännande. Ingen radering vid osäker spar- eller referensstatus. Ingen ny produktionsskrivning eller frontendintegration ingår i denna avslutade installationsomfattning.

## 6. Positiv funktionell produktionsverifiering

Den 27 december 2026 godkändes `KINGAS_POSITIVE_UPLOAD_VERIFICATION_OK` efter exakt ett uppladdningsanrop. Den lokalt normaliserade sRGB-bilden på 122 byte och 64 × 64 px godkändes av oförändrad servervalidering. Publik hämtning gav HTTP 200 med matchande MIME och SHA-256. Administratören kunde lista exakt objektet, anonym listning gav HTTP 200 med noll synliga objekt. SQL92 visade aktiv RLS för en simulerad obehörig autentiserad identitet och noll synliga objekt. SQL92A verifierade objektmetadata och noll receptreferenser. SQL88 före och efter gav 13/13 med identiska ursprungliga datafingeravtryck för recept och privata källor.

Registrerat syntetiskt testobjekt:

| Egenskap | Värde |
| --- | --- |
| Bucket | `recipe-images` |
| Objekt-ID | `a8069217-d129-4ed1-b4a8-fcdfa890f30f` |
| Objektsökväg | `recipes/37ac51ee-ab46-4b05-a14b-1afe5af599bb.webp` |
| Storlek | 122 byte |
| MIME | `image/webp` |
| Receptreferenser | 0 |
| SHA-256 | Matchning mellan uppladdad och hämtad bild verifierad; exakt syntetisk referenshash hämtas från Console före avveckling. |

Det separat godkända engångsskriptet använde befintlig Supabase SDK, kontroll av bucketkonfiguration, exakt objekt-ID/sökväg/metadata och publik bytehash, exakt receptreferensräknare utan receptinnehåll, samt ett enda `remove([path])`-anrop. Det kontrollerade tom rotlista, noll receptreferenser och frånvaro vid publik hämtning före samlad slutmarkör. Nyckeln passerades dolt via standardinmatning till en separat Node-process. Vid oklar status får borttagningen inte upprepas automatiskt. Ingen samtidig recepthantering fick pågå under den kontrollerade borttagningen.

Första borttagningsförsöket stoppades före DELETE (`stage=REFERENCES`, `deletes=0`). SQL93 bekräftade noll receptreferenser med samma bredare UUID-filter som SDK-frågan. `service_role` har schema-USAGE men saknar SELECT för tabellen och kolumnerna `id` och `image_url`. Anpassningen använde därför befintlig publik receptläsning med modern publishable key för HEAD-frågor, medan den moderna servernyckeln endast används för Storage. Totalantalet kontrollerades mot de 15 recept som SQL88 bekräftade. Före och efter borttagning krävdes aktuellt exakt referensantal noll. API-fel, uteblivet antal och faktisk träff redovisas separat. Tre riktade lokala syntetiska fall passerade (0 referenser, faktisk referens och API-fel); de två negativa fallen skickade noll DELETE-anrop. Inga nya GRANT-behörigheter eller policyändringar behövdes.

## 7. Slutlig avveckling och integritet

Den separat godkända korrigerade borttagningen genomfördes framgångsrikt, med `RECIPE_TOTAL` HTTP 200 och 15 recept samt `RECIPE_REFERENCES` HTTP 200 och 0 referenser före och efter. Exakt ett `remove()`-anrop gjordes. Rotlistan var tom efteråt, publik HTTP 400 klassificerades som frånvaro via underliggande 404-status. `KINGAS_SYNTHETIC_IMAGE_REMOVAL_OK` och `KINGAS_SYNTHETIC_IMAGE_CLEANUP_LOCAL_OK`, Node-exitkod 0, noll oklassificerade utdatarader och avvecklad tillfällig nyckelhantering.

Slutlig SQL91 godkänd 10/10: korrekt tom bucket, åtta oförändrade policyer, matchande administratörsidentitet, noll övriga policyer. Slutlig SQL88 godkänd 13/13: 15 ursprungliga recept, 6 privata källor, 0 föräldralösa källor och båda ursprungliga SHA-256-värden oförändrade.

Återstående tillfälliga lokala borttagnings- och mockskript (exakt sex filer) samt den avgränsade tomma temporära katalogen avvecklades efter identitets- och länkgranskning. `KINGAS_3D1_TEMP_CLEANUP_OK`. Ingen ny Docker-miljö skapades för borttagningen. Den tidigare verifierade Docker-inventeringen bevaras som avslutande referens. Inga autentiseringsvärden, engångsskript för fysisk produktionsradering eller dekrypterade backupunderlag har lagts till i Git-underlaget. Återanvändbar testlogik, SQL-kontroller och verifieringsresultat bevaras.

### Erfarenheter för senare paket

- 3D.2: använd explicit sRGB-canvas och ta endast bort ICCP som har genererats av den egna sRGB-exporten. Uppdatera VP8X-flaggans ICC-bit och RIFF-längd; validera därefter med oförändrad WebP-parser. Det riktade lokala testet gav 586 → 122 byte och identisk avkodad färgåtergivning, med `KINGAS_LOCAL_SRGB_WEBP_OK`. Den ursprungliga testfilens SHA-256-skillnad avsåg endast saknad avslutande LF. Testlogiken finns i [ICC-kontrollen](../../tests/storage/production-positive-icc-check.js) och [fortsättningsblocket](../../tests/storage/production-positive-continue.js).
- 3D.4: använd separata läs- och skrivbehörigheter, kontrollera full synlighet för referensurvalet samt framgångsrik exakt räkning innan radering. Detta engångstest använde 15 publika recept enligt SQL88 med verifierad publik läspolicy. För framtida privata eller andra referensbärande objekt måste behörig läsväg omprövas. Bredare GRANT, direkt SQL-radering och automatisk återkörning vid osäkerhet ska undvikas. Ett lyckat sekventiellt referenstest följt av Storage-radering utan andra samtidiga operationer bevisar inte samtidighetssäkerhet. Framtida rensning måste samordnas med sparningar i flera Admin-flikar.
- Produktionens obehöriga autentiserade RLS-kontroll använde en simulerad UID i skrivskyddad SQL-transaktion. Faktisk API-listning verifierades för admin och anonym användare. Ingen separat verklig autentiserad obehörig användares JWT användes.
- Inga nya frontendberoenden, nya produktionsbehörigheter eller ändringar av befintliga recept behövdes. Kommande frontendintegration, bildens livscykel och separata automatiska bildbackuper följer i 3D.2–3D.5 och Etapp 5.
