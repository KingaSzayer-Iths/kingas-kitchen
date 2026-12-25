# Isolerad testmiljö för recepttaggar

SQL-testet körs mot en tom PostgreSQL-databas. Verifieringen använder den
lokala Docker-avbildningen `f98d2cc7f971` med PostgreSQL 14.2 och
`--pull=never`. Containern använder `--network none`, inga publicerade
portar och ett tillfälligt minnesfilsystem för datakatalogen. SQL-filerna
kopieras in och körs med `psql -X -U postgres` inuti testcontainern.

`recipe-tags.test.sql` återskapar 20 receptkolumner före migrationen,
nio representativa tabellvillkor och avsaknaden av egna recepttriggers.
Den återskapar de relevanta tabell- och RPC-behörigheterna för `anon`
och `authenticated`, aktiverar RLS och använder en separat källtabell.
De befintliga lokala CREATE- och UPDATE-migrationerna installeras som
utgångspunkt med samma signaturer och skrivmönster som verifierades i
SQL nr 75. Testet matar sedan in 15 syntetiska recept med äldre
klassificeringar och en syntetisk privat källa.

Testet kör den nya migrationsfilen två gånger mot samma utgångspunkt.
En tillfällig händelsetrigger avbryter första körningen när UPDATE-funktionen
ska ersättas. Testet kräver att kolumnen, internschemat och RPC-definitionerna
återställs innan det kör den oförändrade migrationen igen. Ett syntetiskt
källvillkor framkallar separata skrivfel för att testa att recept- och
källändringar rullas tillbaka tillsammans.

Testets tabellschema och RLS-policyer är en syntetisk modell av de
verifierade förutsättningarna i SQL nr 73–77. De utgör ingen fullständig
kopia av Supabase-projektet. `auth.uid()` simuleras i PostgreSQL med
syntetiska anrop. Supabase Auth, PostgREST, API:ets schema-cache,
plattformsspecifika tillägg och produktionsbelastning ingår inte i testet.
Produktionen kan använda en annan PostgreSQL-version eller annan
behörighetskonfiguration. De verifierade resultaten gäller SQL och RLS
i PostgreSQL 14.2 med den här syntetiska modellen.
