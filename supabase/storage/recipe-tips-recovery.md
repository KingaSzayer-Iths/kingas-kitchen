# SQL101 – Avgränsad återställningsmetadata för Etapp 3C.1

## Bakgrund och omfattning

Den aktuella SQL88 är godkänd 13/13: 15 recept, 6 privata källor och båda tidigare registrerade datafingeravtrycken är identiska. SQL100 är godkänd med 22/22 sammanfattningsvärden och 4/4 tidigare säkerhets- och RPC-fingeravtryck. Storage-bucketen är tom. Registret innehåller en permanent spärrad sökväg, ingen frikopplingspost och en samordningsrad, utan aktiva reservationer eller väntande verifieringar.

Den verifierade backupen från 15 december 2026 föregår bildlivscykelmigrationen. Migrationsfilen beskriver schema, funktioner och behörigheter, medan SQL101 bevarar de senare faktiska registervärdena, inklusive operation_id, changed_at, projekt-origin och coordination.revision. Ingen ny fullständig backup eller provåterställning ingår i denna komplettering.

## Export och integritetskontroll

1. Ingen samtidig recepthantering, bilduppladdning eller bildrensning. Kör hela [SQL101](recipe-tips-recovery-export.sql) i rätt produktionsprojekt med SQL Editor. Förväntat är en resultatrad, `read_only: true` och `matches_sql100: true`.
2. Kopiera endast resultatet som JSON till urklipp, utan att ladda ned en fil eller dela innehållet i chatten. Stäng av historik och synkronisering av urklipp före kopiering.
3. I PowerShell i projektmappen, kör `node tests/sql/capture-lifecycle-recovery.mjs "<befintlig skyddad backupkatalog utanför Git>"`. Ange den verkliga, tidigare verifierade backupkatalogen. Skriptet validerar alla tre kanoniska tabelltexter mot SQL100, bekräftar registerformen och försöker rensa den verifierade exporten från det aktuella urklippet. Om Windows stoppar urklippsrensningen fortsätter krypteringen med den redan verifierade exporten i minnet och skriptet visar `SQL101_CLIPBOARD_MANUAL_CLEAR_REQUIRED` med aktuell delkontroll. Rensa då urklippet manuellt efter körningen genom att kopiera valfri ofarlig text, med urklippshistorik och synkronisering fortsatt avstängda.
4. GnuPG 2.2.29 från Git for Windows används med AES256 och en separat tillfällig hemkatalog. Lösenfrasen anges i dess separata Windows-pinentrydialog. Ingen lösenfras skickas via argument, miljövariabler eller projektfiler. Användaren bekräftar lösenfrasen vid krypteringen och anger den igen vid dekrypteringskontrollen. Innehållet hanteras i processminnet och endast den krypterade filen skrivs utanför Git. Skriptet avbryter om någon kontroll avviker.
5. Skriptet läser den krypterade filen, verifierar dess SHA-256, dekrypterar den i minnet, kräver godkänd GnuPG-integritetskontroll och jämför exakt innehåll samt tre tabellfingeravtryck. Efter kontrollerad avveckling av det egna GnuPG-hemmet visas `KINGAS_SQL101_RECOVERY_OK`, filnamn och krypterad SHA-256. En eventuell `.pending`-fil är krypterad men ännu inte godkänd. Vid fel görs ingen automatisk omkörning.

Registrera endast slutmarkör, filnamn, filens SHA-256 och kontrollresultat i rapporten. Den faktiska metadataexporten ska förbli i den skyddade backupmiljön. De tre tabellerna lagras som PostgreSQLs ursprungliga kanoniska JSON-texter. Återserialisera inte deras innehåll genom numeriska JavaScript-värden, eftersom revisionsnummer och tidsstämplar måste bevaras exakt.

## Återställningsordning (planerad, separat godkännande)

1. Återställ den tidigare verifierade krypterade receptbackupen och tillhörande behörighetsunderlag i en behörighetsmässigt isolerad miljö. Kontrollera receptdata och privata källor. Återanvänd verifierade senare tagg-, Storage- och bildlivscykelmigrationer, konfiguration och installationsunderlag i rätt ordning.
2. Återskapa den publika bucketen och dess verifierade behörigheter. I denna återställningspunkt ska bucketen vara tom. Kontrollera att bildlivscykelschemat och dess funktioner finns och att ingen applikationsskrivning eller fysisk rensning kan pågå.
3. Dekryptera SQL101 och verifiera de tre kanoniska fingeravtrycken. Använd PostgreSQLs typade `jsonb_populate_recordset` mot respektive tabelltyp för att bevara UUID, text, timestamptz och bigint utan precisionstapp. Återställ först sökvägsregistret och därefter eventuella frikopplingsposter. I detta ögonblick ska den identifierade sökvägen återställas som `deleted`, med exakt bevarat objekt-ID, operation-ID och ändringstid. Samordningsradens origin och revision återställs exakt efter övriga register- och receptoperationer. Allt sker i en separat godkänd transaktion mot återställningsmiljön, med avbrott vid oväntade befintliga rader eller konflikter. Ingen generell överskrivning eller rensning av ett aktivt register.
4. Jämför samma tre kanoniska SQL101-fingeravtryck och kontrollera permanent spärrad sökväg, frånvarande objekt, tom inventering och noll referenser. Kontrollera även receptdata, privata källor och relevanta säkerhetsregler innan miljön tas i bruk. En faktisk återställning av hela den hanterade tjänstemiljön återstår till separat beslut om återställningsövning.

## Verifieringsstatus

Lokalt är fem syntetiska kontroller av exportformat, kanoniska kontrollsummor och avvisande av manipulerat underlag godkända. En avgränsad syntetisk AES256-kryptering och dekryptering med GnuPG, inklusive integritetsstatus och isolerad agentavveckling, är godkänd.

SQL101 i produktion är genomförd och godkänd den 1 januari 2027. `read_only` och `matches_sql100` är true. Efter ett första avbrott i urklippshanteringen före GnuPG-isoleringen lyckades den korrigerade lokala hanteringen. `SQL101_REFERENCE_FINGERPRINTS_OK 3/3`, `SQL101_CLIPBOARD_CLEARED` och `KINGAS_SQL101_RECOVERY_OK` är rapporterade. Båda Windows-lösenfrasdialogerna fungerade. Krypteringen, verifieringen av den lagrade krypterade filen, dekrypteringen i minnet med godkänd GnuPG-integritet, byteexakt jämförelse, samtliga tre kanoniska tabellfingeravtryck och avvecklingen av det isolerade GnuPG-hemmet är därmed godkända enligt skriptets slutmarkör.

| Kontroll | Registrerad referens |
| --- | --- |
| Krypterad fil | `recipe-image-lifecycle-sql101-66133c66-069e-4729-8b1b-e6b170ab6082.gpg` |
| Krypterad SHA-256 | `d4d10fb069f3121cb5eb18a5c545f340c2aa92c5b59f30bd898b86747726b84c` |
| paths_sha256 | `4bb98da3e70ef87347908b1261e9668a5245f2b441bdafecc54d761e98928b0b` |
| detachments_sha256 | `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945` |
| coordination_sha256 | `15e66d6053e905a06ad0535b29779f491e958d27bf2ca104dd41fb8f04587cc0` |

Filen förvaras i projektägarens uppgivna skyddade backupkatalog utanför Git. Katalogen och dess överordnade katalog verifierades före körningen som befintliga kataloger utan reparse point. Endast referenserna ovan dokumenteras i projektet.

## Bedömning inför SQL102

Den verifierade historiska backupen, senare godkända migrations- och installationsunderlag samt den nya verifierade krypterade metadataexporten ger tillsammans tillräcklig återställningsberedskap för den avgränsade additiva tipsmigrationen, så länge produktionsförutsättningarna förblir oförändrade. SQL88 bekräftar de ursprungliga datafingeravtrycken och SQL100 bekräftar schema, säkerhetsreferenser och aktuellt bildregister. SQL101 bevarar nu exakt innehåll för samtliga tre registertabeller. Ingen egen bildfil behöver återställas eftersom bucketen är tom. En fullständig provåterställning av hela den nuvarande hanterade tjänstemiljön återstår enligt den redan godkända omfattningen för Etapp 5.

Föreslagen SQL102 är originalfilen [20270101120000_add_recipe_tips.sql](../migrations/20270101120000_add_recipe_tips.sql), SHA-256 `0c094c448a80a37923a4382e1dcf5c5f5cec279ab2f03263c3380c6a56d33334`. Kör hela transaktionen exakt en gång efter separat godkännande och utan samtidig recepthantering eller bildlivscykeloperation. Vid fel eller osäkert COMMIT stoppas fortsättningen för katalogkontroll innan eventuell omkörning eller återgång. Efter godkänd migration följer skrivskyddad kontroll av den nya nullable tipskolumnen, NULL för alla befintliga recept, nya CREATE-/UPDATE-definitioner och bevarade säkerhetsattribut, DELETE, befintliga policyer och behörigheter, datafingeravtryck med tipskolumnen exkluderad vid behov, samt de tre exakt oförändrade bildlivscykelfingeravtrycken.

SQL102 är uttryckligen godkänd för den registrerade oförändrade migrationsfilen under förutsättning att produktionsläget är oförändrat. Själva körningsresultatet återstår. [SQL103](recipe-tips-postflight.sql) är förberedd och riktat verifierad i isolerad PostgreSQL 17.12 (6/6 kontroller, inklusive avveckling med oförändrad ursprunglig Docker-inventering). Kontrollfrågan jämför nya funktionskroppar med migrationsreferenser, rekonstruerar enbart den tidigare definitionstexten för SQL100:s samlade RPC-fingeravtryck, bevarar DELETE-definitionens ursprungliga radslut och jämför befintliga ACL, policyer och exakt bildlivscykelmetadata. SQL104 ska återanvända den faktiska sparade SQL88-frågans kanoniska dataprojektion och kontrollera de tidigare receptfälten och tagglistorna, med tips utelämnat från det historiska fingeravtrycket.

SQL102 genomfördes framgångsrikt (`Success. No rows returned`). SQL103 bekräftar 31/31 sammanfattningsvärden, samtliga tre funktionskroppar exakt matchande migrationsreferenser efter normalisering av radslut, 3/3 oförändrade ACL-/policyfingeravtryck och 3/3 exakt oförändrade bildlivscykelfingeravtryck. Det ursprungligen rekonstruerade historiska RPC-fingeravtrycket avvek (`2e9edeb1ecc62d675d551ca0d01bf61434a43f19fec4c12e0e5ff5cf4cf6091a` jämfört med SQL100 `440b046e6b98d0abdeb04d3a16e181aaa626fe93d184100cfc942cadde0d5a9a`). [SQL103A](recipe-tips-rpc-diagnostic.sql) undersökte enbart denna avvikelse genom att återskapa de historiska funktionskropparna samt testa samtliga åtta kombinationer av LF/CRLF med PostgreSQLs oförändrade genererade funktionshuvuden och aktuella ägare/ACL. Den riktade syntetiska kontrollen i PostgreSQL 17.12 godkändes 4/4 och identifierade den avsiktligt varierade historiska CRLF-kombinationen exakt. Testcontainern avvecklades med oförändrad Docker-inventering.

SQL103A i produktion är godkänd enligt projektägarens resultatrapport. Samtliga tre historiska funktionskroppar matchade migrationsunderlaget, exakt en av åtta radslutskombinationer matchade SQL100 och denna använde CRLF för alla tre RPC-funktionerna. Det historiska fingeravtrycket återfanns exakt: `440b046e6b98d0abdeb04d3a16e181aaa626fe93d184100cfc942cadde0d5a9a`. Avvikelsen i SQL103 är därmed förklarad av radslutsnormaliseringen i rekonstruktionsmetoden. Ägarskap, direkta RPC-behörigheter och PostgreSQLs tidigare genererade funktionsdefinitioner är verifierade genom den exakta historiska hashmatchningen. SQL103A rapporterades skrivskyddad. SQL104 och slutgodkännande av migrationen återstår.

SQL104 utgår från en kopia av den sparade SQL88-frågan. Den enda avsedda ändringen av receptfingeravtryckets dataprojektion är `to_jsonb(r) - 'tag_ids'` till `to_jsonb(r) - 'tag_ids' - 'tips'`. Samtliga övriga uttryck, sessionsinställningar, sortering, serialisering och taggkontroller bevaras. SQL103:s kontroll av 15 NULL-tips återanvänds.

SQL104 är genomförd och det fullständiga JSON-resultatet har jämförts med SQL88: 13/13 kontrollvärden matchar exakt. Båda recept- och källfingeravtrycken är identiska med de historiska referenserna. Samtliga tidigare kontroller återanvänds. Den avgränsade produktionsverifieringen av SQL102 är därmed slutförd utan nya funktionella produktionsskrivningar. SQL103A dokumenteras enligt projektägarens godkända resultatrapport; dess fullständiga JSON-bilaga var inte tillgänglig. Inga nya backupkörningar eller provåterställningar har utförts.

| SQL104-kontroll | Faktiskt resultat |
| --- | --- |
| recipe_count | 15 |
| recipes_sha256 | `38a7f71dc51ca1b0f092d16477eccd21e6058b05e6d92bc35a48eca44e9c9fb2` |
| private_source_count | 6 |
| private_sources_sha256 | `3c4f9ae0afd71bfd5935b5a856a6cb878141d9559f7920ef9c2321babea99998` |
| orphan_source_count | 0 |
| empty_tag_count | 15 |
| null_tag_count | 0 |
| nonempty_tag_count | 0 |
| session_timezone | UTC |
| session_date_style | ISO, MDY |
| session_interval_style | postgres |
| session_extra_float_digits | 0 |
| read_only | true |
