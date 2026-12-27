# Isolerade Storage-tester – Etapp 3D.1

Verifiering den 26 december 2026 av den föreslagna publika bucketen `recipe-images`. Samtliga 28 behörighets- och Storage-tester passerade, och samtliga fem innehållsprober genomfördes. Originalutskriften finns i [test-results.txt](test-results.txt).

## Testmiljö

| Avbildning | Verifierad manifest-digest |
| --- | --- |
| `supabase/postgres:17.6.1.136` | `sha256:f371b5f3f2ac0a05703f33d6e6134515fb2498cab708fb948a0aeb7481467c00` |
| `supabase/gotrue:v2.200.0` | `sha256:d802683e59043f37d2e08be01cdbdc496f0003d971b0baff6963060180cc601e` |
| `supabase/storage-api:v1.112.8` | `sha256:7f7f2b14b0e47b30fecc79fc46603f56d411c930a474109429c68b7da5ed4ba4` |

Linux AMD64, Docker 20.10.12, PostgreSQL 17.6. Auth och Storage API användes direkt via ett separat internt nätverk, utan API-gateway eller publicerade portar. PostgreSQL 17.12 i produktionen och den hanterade Storage-tjänsten omfattades inte av verifieringen. Varken Supabase CLI eller applikationsberoenden installerades.

Avveckling slutverifierad med `KINGAS_STORAGE_CLEANUP_OK`. Tre testcontainrar, ett testnätverk, tre oanvända testavbildningar och den temporära katalogen togs bort. Samtliga ursprungliga Docker-resursidentiteter bevarades (30 containrar, 12 avbildningar, 33 volymer, 8 nätverk).

## Återanvändning efter separat godkännande

- Använd en ny temporär katalog med namn `kingas-storage-test-3d1-` följt av tolv unika hexadecimala tecken. Använd aldrig en produktionskonfiguration eller befintligt projektnätverk.
- Inventera Docker-resurser och kontrollera tillgängligt minne och disk. Spara ursprungliga fullständiga container-ID:n, image-ID:n med taggar, volymnamn och nätverks-ID:n med namn i `baseline.json` i den temporära katalogen. Nycklarna är `containers`, `images`, `volumes` och `networks` med arrayer av strängar. Använd samma format som `docker ps -aq --no-trunc`, `docker image ls --no-trunc --format '{{.ID}} {{.Repository}}:{{.Tag}}'`, `docker volume ls -q` respektive `docker network ls --no-trunc --format '{{.ID}} {{.Name}}'`.
- Hämta eller återanvänd de tre exakta avbildningarna efter kontroll av manifest-digest, plattform och befintliga taggreferenser. Skriv inte över en befintlig tagg. `prepare.ps1` startar avbildningarna med `--pull=never` och deras lokalt verifierade image-ID:n.
- Kör `prepare.ps1 -testRoot <temporär katalog>` för konfiguration av internt nätverk och syntetiska tjänster. Skriptet registrerar resursidentiteter omedelbart och verifierar isoleringen. `-ResumeDatabase` är enbart avsett för separat granskad fortsättning efter att endast den registrerade testdatabasen skapats.
- Kör `verify.ps1 -testRoot <temporär katalog>` från testskriptets filplats för att kopiera syntetisk fixtur och testkod till Storage-containern, skapa två användare via lokal Auth, skapa bucketen, installera testpolicyer och köra testerna. Kör bara en gång per nytt, tomt testutgångsläge. Vid fel bevaras testmiljön och delresultaten för separat granskning.
- Kontrollera exakt före- och efterinventering, nätverksmedlemskap och frånvaro av publicerade portar. Avveckla de registrerade testresurserna och temporära katalogen först efter separat godkännande. Avbildningar som fanns före körning eller används av andra resurser ska bevaras.

`storage-test.cjs` och `test.jpg` är byteidentiska kopior av den faktiskt använda testkoden och JPEG-fixturen. `prepare.ps1` har anpassats till ett nytt unikt katalognamn vid återanvändning. `verify.ps1` samlar den utförda orkestreringen och `test-policies.sql` använder en psql-variabel för den syntetiska administratörens ID. Dessa återanvändningsanpassningar har kontrollerats statiskt, men den nya sammanhållna körvägen har inte körts om. Inga verkliga eller tidigare temporära autentiseringsuppgifter ingår. Alla testtoken och lösenord genereras vid körning och testskriptet kontaktar enbart interna tjänsteadresser.

## Begränsningar och framtida regressionstester

- Storage kontrollerade tillåten deklarerad MIME-typ och faktisk storlek, men alla fem innehållsprober accepterades under MIME-typen `image/webp`. Byteintegriteten kontrollerades efter hämtning. De programmatiskt konstruerade dimensions- och EXIF-fixturerna avkodades inte oberoende av testkoden.
- Testpolicyerna representerar det tidigare godkända förslaget med direkt administratörsuppladdning. Använd dem som regressionsreferens. Produktionspolicyerna ska senare anpassas så att uppladdning måste gå via kompletterande servervalidering, inklusive spärr mot signerade uppladdningslänkar och övriga skrivvägar.
- Innan serverfunktionen godkänns ska regressionerna utökas med oberoende verifierade WebP-fixturer, faktisk avkodning, ogiltiga bitströmmar, manipulerad MIME-typ, dimensioner, animering, metadata, storleksgränser, autentiseringsfel och misslyckade eller osäkra uppladdningsresultat. Även det framtida serverfallet måste testas utan produktionsanslutning.

Officiella referenser: [Supabase Storage-behörigheter](https://supabase.com/docs/guides/storage/security/permissions) och [Docker-portpublicering](https://docs.docker.com/engine/network/port-publishing/).
