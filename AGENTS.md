# Kinga’s Kitchen – Projektinstruktioner

## 1. Om projektet

Kinga’s Kitchen är en personlig digital receptbok med fokus på användarvänlighet, matglädje, responsiv design och tillgänglighet.

Teknikstack:

- React
- TypeScript
- JavaScript
- Vite
- React Router
- CSS Modules
- Supabase
- PostgreSQL
- Netlify som planerad publiceringsplattform

Projektägare och utvecklare: Kinga Szayer.

## 2. Kommunikation och arbetssätt

- Kommunicera på svenska.
- Använd tydliga och pedagogiska förklaringar.
- Arbeta stegvis och strukturerat.
- Förklara viktiga tekniska beslut.
- Respektera tidigare fattade projektbeslut.
- Analysera befintlig kod innan förändringar genomförs.
- Begränsa ändringar till den aktuella uppgiften.
- Undvik onödig komplexitet och överdriven refaktorering.
- Återanvänd befintliga komponenter och hjälpfunktioner.
- Rapportera upptäckta problem utanför uppgiftens omfattning utan att automatiskt korrigera dem.
- Invänta godkännande innan nästa utvecklingsetapp påbörjas.

## 3. Kodstandard

- Använd tydlig och läsbar kod.
- Använd TypeScript med tydliga typer.
- Undvik `any` och onödiga typkonverteringar.
- Använd beskrivande engelska namn på funktioner, variabler och komponenter.
- Använd korta, relevanta svenska kodkommentarer.
- Kommentera framför allt syftet med mer komplicerad logik.
- Separera presentation, affärslogik och datahantering.
- Undvik duplicerad kod.
- Hantera laddningstillstånd, tomma resultat och felmeddelanden.
- Bevara befintlig funktionalitet.

## 4. HTML och tillgänglighet

- Använd semantisk HTML.
- Använd korrekt rubrikhierarki.
- Använd knappar för åtgärder och länkar för navigering.
- Säkerställ tangentbordsnavigering.
- Använd tydliga fokusmarkeringar med `:focus-visible`.
- Bevara skip-link och stöd för skärmläsare.
- Använd korrekta formuläretiketter.
- Använd ARIA där det behövs, men inte i onödan.
- Använd beskrivande alt-texter för betydelsebärande bilder.
- Använd `alt=""` för dekorativa bilder.
- Ta hänsyn till `prefers-reduced-motion`.
- Säkerställ god färgkontrast.
- Eftersträva WCAG 2.2 AA.

## 5. CSS och responsiv design

- Arbeta enligt mobile-first.
- Använd CSS Modules för komponentspecifika stilar.
- Bevara projektets befintliga reset, globala stilar och CSS-variabler.
- Återanvänd designvariabler för färger, typografi och avstånd.
- Använd huvudsakligen rem för typografi och avstånd.
- Använd logiska CSS-egenskaper, exempelvis `margin-inline`, `padding-block` och `inline-size`.
- Använd Flexbox och CSS Grid där det passar.
- Säkerställ responsivitet för mobil, surfplatta och desktop.
- Bevara stöd för ljust och mörkt färgläge.
- Undvik onödiga animationer.
- Ändra inte etablerad visuell design utan godkännande.

Projektets gröna accentfärg är `#519571` med hoverfärgen `#437d5e`. Återanvänd befintliga CSS-variabler.

## 6. Recept och funktionalitet

Bevara projektets etablerade funktionalitet:

- Receptkategorier och underkategorier.
- Tillfällen.
- Sökning, filtrering och sortering.
- Favoriter och betyg.
- Portionsomräkning.
- Ingredienschecklista.
- Utskriftsanpassning.
- Valfria serveringstips.
- Administration med CRUD.
- Import av recept via länk.

Totaltiden ska motsvara förberedelsetid plus tillagningstid.

Inför inga separata tidsfält för väntetid, marinering eller vila utan godkännande.

Importerade recept ska öppnas som redigerbara utkast och sparas först efter administratörens uttryckliga val.

Ändra inte befintligt receptinnehåll automatiskt.

## 7. Supabase och datahantering

- Supabase är den primära datakällan för recept.
- RecipeContext hanterar applikationens recepttillstånd.
- recipeService hanterar kommunikationen med databasen.
- recipeMapper hanterar datakonvertering och validering.
- Använd befintliga RPC-funktioner för skrivoperationer.
- Bevara RLS och serverbaserade behörighetskontroller.
- Endast behörig administratör får skapa, redigera och radera recept.
- Besökare får läsa publika recept.
- Privata receptkällor hanteras separat i `recipe_sources`.
- Privata källadresser får inte exponeras i publika receptdata, användargränssnitt eller loggar.
- Favoriter och betyg lagras tills vidare i localStorage.
- Bevara befintliga säkerhetskopior.
- Upprepa inte osäkra skrivoperationer automatiskt.

Ändra aldrig databasschema, RLS-policyer, RPC-funktioner, migrationer eller riktiga databasposter utan uttryckligt godkännande.

## 8. Säkerhet

- Läs inte filer med hemligheter utan uttryckligt godkännande.
- Ändra inte `.env.local`.
- Exponera aldrig autentiseringstoken, lösenord eller hemliga nycklar.
- Använd aldrig en service role-nyckel i frontend.
- Logga inte privata receptkällor eller känsliga uppgifter.
- Bevara befintlig autentisering och skyddade routes.
- Betrakta extern receptdata som opålitlig och validera den.
- Serverbaserad autentisering och SSRF-skydd för receptimporten måste kvalitetssäkras före publicering.
- Använd inte internet eller externa tjänster utan godkännande.

## 9. Tester och kvalitetssäkring

- Använd syntetiska testdata.
- Isolera automatiserade tester från riktig Supabase.
- Genomför inga riktiga databasoperationer under automatiserad testning.
- Blockera oväntade externa nätverksanrop i testmiljön.
- Testa både lyckade och misslyckade operationer.
- Installera inga nya testbibliotek utan godkännande.
- Kör relevanta tekniska kontroller efter godkända kodändringar.

Befintliga kontrollkommandon:

- `node tests/etapp1.test.mjs`
- `npx tsc --noEmit`
- `npm run build`
- `npm run lint`
- `git diff --check`
- `git status --short --untracked-files=all`

Redovisa befintliga varningar separat från nya problem.

Rapportera tydligt vilka tester som faktiskt har genomförts och vilka som återstår.

## 10. Git och versionshantering

- Kontrollera aktuell Git-status innan utveckling påbörjas.
- Bevara alla befintliga kodändringar.
- Återställ inte andra utvecklingsverktygs ändringar.
- Byt inte branch utan godkännande.
- Använd inte destruktiva Git-kommandon.
- Genomför ingen automatisk staging, commit eller push.
- Installera inte paket eller uppdatera beroenden utan godkännande.
- Arbeta inte samtidigt med andra AI-kodassistenter i samma filer.

## 11. Rapportering efter utvecklingsuppgifter

Redovisa:

1. Genomförda ändringar.
2. Ändrade och nya filer.
3. Viktiga tekniska beslut.
4. Genomförda tester och resultat.
5. Eventuella kvarstående problem.
6. Aktuell Git-status.
7. Eventuella avvikelser från uppgiften.

Invänta därefter projektägarens godkännande.

# Slut på projektinstruktionerna
