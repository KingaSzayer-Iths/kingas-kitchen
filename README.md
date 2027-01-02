# Kingas Kitchen 👩‍🍳

En personlig, modern och tillgänglig digital receptbok byggd med **React**, **TypeScript**, **Vite**, **React Router** och **CSS Modules**.

Utvecklad av **Kinga Szayer**.

---

## Innehållsförteckning

- [Om projektet](#om-projektet)
- [Projektets syfte](#projektets-syfte)
- [Teknikstack och arkitektur](#teknikstack-och-arkitektur)
- [Funktioner](#funktioner)
  - [För besökare](#för-besökare)
  - [För administratör](#för-administratör)
- [Design och visuell identitet](#design-och-visuell-identitet)
- [Tillgänglighet (WCAG 2.2 AA)](#tillgänglighet-wcag-22-aa)
- [Projektstruktur](#projektstruktur)
- [Installation och användning](#installation-och-användning)
- [Information om lagring och säkerhet](#information-om-lagring-och-säkerhet)
- [Framtida förbättringar](#framtida-förbättringar)
- [Författare](#författare)

---

## Om projektet

**Kingas Kitchen** är en digital receptsamling med en varm, hemtrevlig och stilren känsla. Webbplatsen är skapad efter mobile first-principen och erbjuder en mjuk och luftig upplevelse med mjuka pastellfärger, aptitliga matbilder, rundade receptkort och omsorgsfullt utformade mikrointeraktioner.

Applikationen är helt fri från externa CSS-ramverk som Tailwind eller Bootstrap. All styling är skriven från grunden med **CSS Modules**, globala CSS-variabler, CSS-reset och logiska CSS-egenskaper.

---

## Projektets syfte

Syftet med Kingas Kitchen är att samla, organisera och dela mina egna recept på ett strukturerat, vackert och tillgängligt sätt.

Webbplatsen ska inspirera både till snabba vardagsmiddagar och festliga högtider, samtidigt som den fungerar som ett praktiskt verktyg i köket med bockningsbara ingredienslistor, dynamisk portionsomräkning och personliga stjärnbetyg.

---

## Teknikstack och arkitektur

- **React 19:** Funktionskomponenter och moderna React Hooks (`useState`, `useEffect`, `useMemo`, `useId`, `useContext`).
- **TypeScript:** Strikt typade datamodeller (`Recipe`, `Ingredient`, `CategoryInfo`, `OccasionInfo`), props och interfaces.
- **Vite:** Blixtsnabb bygg- och utvecklingsmiljö med HMR (Hot Module Replacement).
- **React Router 7:** Single Page Application (SPA)-routing med dynamiska sökvägar (`/recept/:slug`), URL-synkade filter (`?kategori=...`) och 404-hantering.
- **CSS Modules:** Isolerad, komponentspecifik styling utan namnkonflikter.
- **Designsystem med CSS-variabler:** Central palett i `:root` med variabler för färger, typografi, spacing och logiska egenskaper.
- **localStorage:** Klientbaserad lagring för betyg och favoriter. Recept lagras i Supabase.
- **Semantisk HTML5:** `<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<footer>` och dialoger för skärmläsartillgänglighet.

---

## Funktioner

### För besökare

- 📖 **Utforska recept:** Bläddra bland alla recept presenterade på rundade kort med bild, kategori, tillagningstid, svårighetsgrad och betyg.
- 🔤 **Automatisk alfabetisk sortering:** Alla recept sorteras automatiskt från A till Ö med svensk bokstavsordning (A–Z, Å, Ä, Ö via `localeCompare(..., 'sv')`).
- 🔍 **Realtidssökning (Combobox):** Sök efter recepttitel, huvudkategori, underkategori eller enskilda ingredienser. Förslag visas direkt och kan navigeras med piltangenterna.
- 🎛 **Filtrering & Sortering:** Filtrera på kategori, tillfälle och svårighetsgrad samt sortera efter bokstavsordning, kortast tillagningstid eller nyast först.
- ⭐️ **Stjärnbetyg (1–5 stjärnor):** Betygsätt varje recept med klickbara guldstjärnor och hover-effekt. Betyget sparas lokalt i webbläsaren.
- ♥️ **Favoritmarkering:** Spara favoritrecept genom att klicka på hjärtat. Sparade favoriter visas på en separat favoritsida och räknas i en badge i navigationsmenyn.
- 🍽 **Dynamisk portionsomräkning:** Ändra antal portioner med plus/minus-knappar. Ingrediensmängderna räknas automatiskt om matematiskt i realtid.
- ☑️ **Interaktiv ingredienschecklista:** Bocka av ingredienser under matlagningen. Texten stryks över så du har full koll på vad som redan tillsatts.
- 🖨 **Utskriftsvänligt läge:** Klicka på "Skriv ut recept" för en ren utskrift där webbläsarmenyer, knappar och sidfötter döljs automatiskt via `@media print`.
- 🎠 **Tillgängliga karuseller:**
  - *Kategorikarusell:* Automatisk mjuk växling som pausas vid hover och tangentbordsfokus.
  - *Utvalda recept-karusell:* Visar handplockade favoritrecept med manuell bläddring.

### För administratör

- ➕ **Skapa nya recept:** Komplett formulär med titel, slug, beskrivning, bild-URL med live-förhandsgranskning, alt-text, kategori, underkategori, tillfällen, tider, portioner och svårighetsgrad.
- ✏️ **Redigera befintliga recept:** Ändra ingredienser, instruktioner eller information och spara uppdateringen direkt.
- 🏷️ **Recepttaggar:** Välj bland 21 frivilliga taggar i grupperna Mat & vardag, Tillagningssätt och Säsong. Sparade taggar kan ändras eller rensas och bevaras vid redigering av andra receptfält.
- 🗑 **Radera recept med bekräftelsedialog:** Säker radering skyddad av en modaldialog (`ConfirmDialog`) som förhindrar oavsiktliga borttagningar.
- 📑 **Dynamiska fält:** Lägg till eller ta bort hur många ingrediensrader och instruktionssteg som helst.
- 🔄 **Återställning:** Möjlighet att nollställa till standardrecepten via en återställningsknapp.

---

## Design och visuell identitet

Kingas Kitchen bygger på en personlig färgpalett med mjuka pasteller och hög kontrast:

| Färg | Hexkod | Användning |
| :--- | :--- | :--- |
| **Vanilj / Bakgrund** | `#F9F5F0` | Varm, mjuk bakgrundston |
| **Yta / Vitt** | `#FFFFFF` | Kortytor, formulär och paneler |
| **Mörk plommon** | `#625A80` | Primärfärg för rubriker, logotyp och knappar |
| **Pastellrosa** | `#F4DDE4` | Accentfärg för märken, hover-effekter och ikoner |
| **Salviagrön** | `#DCE8DC` | Accentfärg för svårighetsgrad och etiketter |
| **Lavendel** | `#DCD5ED` | Accentfärg för tillfällen och aktiv sidmarkering |

### Typografi och CSS

- **Rubriker:** Klassiskt, mjukt serif-typsnitt (`Georgia`, `Playfair Display`).
- **Brödtext:** Lättläst, modernt systemtypsnitt med generöst radavstånd.
- **Fluid typografi:** Textstorlekar anpassas sömlöst via `clamp()` utan hackiga brytpunkter.
- **Logiska egenskaper:** Genomgående användning av `padding-inline`, `margin-block` och `border-block`.
- **Mörkt tema:** Förberett via `color-scheme: light dark` och anpassade färgvariabler för mörkt läge.

---

## Tillgänglighet (WCAG 2.2 AA)

Tillgänglighet har varit en central del av utvecklingen från första raden kod:

1. **Tangentbordsnavigering:**
   - En synlig `.skip-link` låter tangentbordsanvändare hoppa direkt förbi menyn till huvudinnehållet via `Tab`.
   - Hamburgermenyn och sökrutan kan stängas direkt med `Escape`.
   - Tydlig, anpassad fokusindikering via `:focus-visible` med 3px offset.
2. **Skärmläsarstöd & ARIA:**
   - Korrekt rubrikhierarki (`h1` till `h3`).
   - Sökfält med ARIA Combobox-mönster (`role="combobox"`, `aria-autocomplete="list"`).
   - Favoritknappar med `aria-pressed` och dynamiska `aria-label`.
   - Stjärnor med individuella och grupperade `aria-label`.
   - Dekorativa ikoner har `aria-hidden="true"`.
3. **Minskad rörelse (`prefers-reduced-motion`):**
   - Karusellernas auto-växling och CSS-övergångar respekterar användarens inställning i operativsystemet och stängs av vid behov.
4. **Färgkontrast:**
   - Textfärgen `#2F2A38` och rubrikfärgen `#625A80` mot vaniljfärgad bakgrund `#F9F5F0` överstiger WCAG AA-kravet med god marginal.

---

## Projektstruktur

```text
kingas-kitchen/
├── public/
│   ├── images/
│   │   ├── recipes/
│   │   └── categories/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── CategoryCard/            # Enskilt kategorikort
│   │   ├── CategoryCarousel/        # Horisontell karusell med auto-växling
│   │   ├── ConfirmDialog/           # Modaldialog för bekräftelse vid radering
│   │   ├── FavoriteButton/          # Klickbart hjärta med micro-interaction
│   │   ├── FeaturedCarousel/        # Manuell karusell för utvalda recept
│   │   ├── Footer/                  # Sidfot med länkar och dynamiskt copyright-år
│   │   ├── Header/                  # Toppnavigation med sökfält och mobilmeny
│   │   ├── Hero/                    # Välkomnande hero-sektion
│   │   ├── IngredientList/          # Checklista med dynamisk portionsomräkning
│   │   ├── Rating/                  # 1–5 stjärnbetyg
│   │   ├── RecipeCard/              # Återanvändbart receptkort
│   │   ├── RecipeForm/              # Formulär för att skapa/redigera recept
│   │   └── SearchBar/               # Realtidssökning med ARIA combobox
│   ├── context/
│   │   ├── RecipeContext.tsx        # Publikt recepttillstånd och CRUD via Supabase
│   │   └── RecipeInteractionContext.tsx # Tillstånd för favoriter och stjärnbetyg
│   ├── data/
│   │   ├── categories.ts            # Central definition av 15 huvudkategorier och 92 underkategorier
│   │   ├── occasions.ts             # Central definition av 13 tillfällen
│   │   ├── tags.ts                  # Centralt register för 21 frivilliga recepttaggar
│   │   └── recipes.ts               # Basreceptsamling på svenska
│   ├── pages/
│   │   ├── Admin/                   # Receptadministration
│   │   ├── Categories/              # Kategorisida
│   │   ├── Favorites/               # Sparade favoriter
│   │   ├── Home/                    # Startsida
│   │   ├── NotFound/                # 404-sida
│   │   ├── Occasions/               # Tillfällessida
│   │   ├── RecipeDetails/           # Detaljsida för enskilt recept
│   │   └── Recipes/                 # Receptkatalog med filtrering och sortering
│   ├── styles/
│   │   ├── globals.css              # Globala elementstilar och fokusring
│   │   ├── reset.css                # Modern CSS Reset
│   │   ├── utilities.css            # Hjälpklasser (.container, .visually-hidden, .skip-link)
│   │   └── variables.css            # Färgpalett, typografi, spacing och mörkt tema
│   ├── types/
│   │   └── recipe.ts                # TypeScript-definitioner
│   ├── utils/
│   │   └── sorting.ts               # Svensk alfabetisk sortering (A–Ö)
│   ├── App.tsx                      # Routing och layoutstruktur
│   └── main.tsx                     # React-applikationens startpunkt
├── index.html                       # HTML-ingång med svenska SEO-taggar
├── package.json                     # Beroenden och skript
├── tsconfig.json                    # TypeScript-konfiguration
├── vite.config.ts                   # Vite-konfiguration
└── README.md                        # Denna dokumentation
```

---

## Installation och användning

### Förutsättningar

- [Node.js](https://nodejs.org/) (version 18 eller senare rekommenderas).
- npm (eller pnpm/yarn).

### Kom igång

1. **Klona repot eller navigera till projektmappen:**
   ```bash
   cd kingas-kitchen
   ```

2. **Installera projektets beroenden:**
   ```bash
   npm install
   ```

3. **Starta utvecklingsservern:**
   ```bash
   npm run dev
   ```
   Öppna den länk som visas i terminalen (vanligtvis `http://localhost:5173`) i din webbläsare.

4. **Kompilera för produktion (TypeScript-kontroll och bygge):**
   ```bash
   npm run build
   ```

5. **Förhandsgranska produktionsbygget:**
   ```bash
   npm run preview
   ```

---

## Information om lagring och säkerhet

Publika recept läses från Supabase via en uttrycklig kolumnlista. Administrationen använder Supabase Auth och befintliga RPC-funktioner med databasens behörighetskontroller. Privata källadresser hämtas separat och visas skrivskyddade för administratören. Personliga betyg och favoriter lagras i `localStorage`.

Inför sparning jämför administrationen de publika receptfälten med aktuella **kända privata källadresser**, inklusive importens ursprungs- och slutadress när de finns. Kontrollens räckvidd är direkt förekomst av adresserna. Indirekta hänvisningar, omdirigeringar och okända adressvarianter kan fortfarande avslöja källwebbplatsen. Jämförelsen tar bort kända spårningsparametrar och fragment och behåller frågeparametrarnas ordning, eftersom deras ordning kan påverka hur servern tolkar adressen.

Administrationen låser skrivåtgärder inom klienten och jämför dubbletter mot en ny hämtning. Samtidiga klienter kan ändå passera samma kontroll. Paginerad läsning använder stabil sortering, deduplicering och kontroll av rapporterat antal. Sidornas innehåll kan förskjutas om andra klienter skriver samtidigt, eftersom sidorna hämtas i separata anrop. Avbrytning eller utloggning i klienten kan lämna en redan påbörjad serverskrivning igång.

### Recepttaggar – verifierad produktionsmigration (Paket 9)

Verifieringsstatus den 25 december 2026. Den godkända migrationen `supabase/migrations/20261215120000_add_recipe_tag_ids.sql` har körts atomärt i Supabase-produktionen (SQL85). Den lägger till `recipes.tag_ids` som en frivillig lista med 21 tillåtna tagg-ID:n, en validerad CHECK-constraint och interna valideringsfunktioner. CREATE och UPDATE stöder taggar, inklusive äldre klienter som utelämnar fältet. DELETE, RLS och befintliga behörigheter har verifierats som bevarade.

Den installerade migrationsversionens tidigare verifierade SHA-256 är `e81b3d3deee45e66f1a27701daa4ff1f409a55a63ebab562aabd869263710260`.

| Verifiering | Godkänt resultat |
| --- | --- |
| Isolerade applikations- och migrationstester | 158/158 applikationstester samt 16/16 SQL-tester i både PostgreSQL 14.2 och 17.12. I PostgreSQL 17.12 även 25/25 slutlägeskontroller. |
| Säkerhetskopia och provåterställning | Krypterad backup från 15 december 2026, verifierad återställning av applikationsdatabasen och 59/59 funktionella tester av den tidigare RPC- och RLS-versionen. |
| Förkontroller SQL79–84 | Schema, RPC-funktioner, behörigheter, antal och datafingeravtryck godkända inför migrationen. |
| Efterkontroller SQL86–88 | 62/62 sammanfattningskontroller godkända. Alla 15 recept och 6 privata källor bevarade med oförändrade SHA-256-fingeravtryck för ursprungliga data, 0 föräldralösa källor och 15 tomma tagglistor. |
| PostgREST | Internschemat `recipe_tag_internal` är inte exponerat. Två receptanrop gav HTTP 200 och returnerade alla 15 recept, inklusive `tag_ids`. |
| Lokal frontend | 6/6 skrivskyddade kontroller på `localhost:5173` godkända för receptlistan, receptdetaljer, sökning, kategorier, tillfällen och Admins redigeringsformulär. |

Provåterställningen verifierade applikationsdatabasen med lokal Auth-simulering. En fullständig återställningsverifiering av Supabases hanterade miljö återstår som en separat uppgift. Funktionella skrivtester i produktionen kräver separat godkännande. Återstående taggfunktioner och arbetsordning beskrivs i [projektplanen](PROJECT_PLAN.md#etapp-3b--status-och-återstående-arbete).

### Taggväljare i Admin – verifierade sparflöden

Verifieringsstatus den 25 december 2026. Taggväljaren använder det centrala registret och befintliga RPC-funktioner. Valen jämförs med formulärets ursprungliga taggar, oberoende av klickordning. Oförändrade val utelämnas från UPDATE, medan en avsiktligt rensad lista skickas som `[]`.

| Verifiering | Godkänt resultat |
| --- | --- |
| Automatiserade tester | 162/162, inklusive fyra nya taggtester. TypeScript, TypeScript-build, isolerat Vite-produktionsbygge och Git-whitespace godkända. Oxlint gav 0 fel och 7 befintliga varningar. |
| Manuell responsivitet | Mobil 390 × 844, iPad Mini och laptop. Samtliga tre grupper, checkboxar, tangentbordsnavigering och fokusmarkeringar godkända. |
| Osparade ändringar | 3/3 kontroller godkända för fortsatt redigering, återställda taggval och förkastade ändringar. |
| Funktionella produktionsskrivningar | 6/6 kontroller godkända med ett tillfälligt syntetiskt recept utan privat källa. Skapande med taggar, uppdatering av beskrivning utan `tag_ids`, ändrade taggval, uttrycklig rensning, radering och slutlig integritetskontroll. |
| Slutlig SQL88 | 13/13 kontrollvärden godkända. 15 ursprungliga recept, 6 privata källor, 0 föräldralösa källor och 15 tomma tagglistor. Båda ursprungliga SHA-256-fingeravtrycken matchar SQL84 exakt. |

Det ursprungliga CREATE-anropet fångades inte i Network. Skapandet verifierades genom det sparade receptet och återöppning av formuläret. Ett missat taggval kompletterades genom en ytterligare sparning av samma syntetiska recept. Testreceptet har raderats med verifierat ID och slutkontrollen bekräftar att ursprungliga data är oförändrade.

---

## Framtida förbättringar

Planerade funktioner och verifierade förbättringar:

- [x] **Bildlagring i molnet (Etapp 3D):** Uppladdning av egna receptbilder via Supabase Storage, lokal optimering, urklipp, dra och släpp, säker bildhantering och kontrollerad rensning. Se [samlad slutverifiering](#etapp-3d5--samlad-slutverifiering).
- [x] **Recepträknare i Admin:** Visa totalt antal recept ovanför tabellen med den befintliga receptlistan som datakälla, utan extra API-anrop.
- [x] **Timer och förbättrad matlagningsupplevelse (Etapp 3C):** Timer under ingredienserna, svenska timerförslag, individuella samtidiga timers och kompakt gemensam dialogdesign. Se [slutrapporten](#etapp-3c--timer-och-förbättrad-matlagningsupplevelse).
- [x] **Tips och praktiska matlagningsråd (Etapp 3C.1):** Frivilligt receptfält Tips för tillagningsknep, alternativa ingredienser, förvaring och infrysning, separat från Serveringstips. Se [slutrapporten](#etapp-3c1--tips-och-praktiska-matlagningsråd).
- [x] **Kompakta avslutade tillagningssteg (Etapp 3C.2):** Avklarade instruktioner fälls ihop med bevarad timerfunktion och fullständig utskrift. Se [slutrapporten](#etapp-3c2--kompakta-avslutade-tillagningssteg).
- [ ] **Ingredienser per tillagningssteg (Etapp 3C.3):** Portionsanpassade ingredienskopplingar med stöd för delmängder och kompakt presentation under instruktionerna. Se [projektplanen](PROJECT_PLAN.md#etapp-3c3--ingredienser-per-tillagningssteg-planerat).
- [ ] **Smart inköpslista (Etapp 4B):** Lokal, portionsanpassad inköpslista från ett eller flera recept med egen hantering, sortering, avbockning, utskrift, kopiering och delning. Se [inköpslistans krav i projektplanen](PROJECT_PLAN.md#etapp-4b--smart-inköpslista).
- [ ] **Personliga kockanteckningar:** Möjlighet att spara egna tips och anpassningar per recept.
- [ ] **Integritet, GDPR, cookies och användarvillkor (Etapp 5):** Granska faktisk webbläsarlagring, personuppgiftsbehandling och externa tjänster inför offentlig publicering. Utred samtycke, radering av lokalt sparade uppgifter och policydokument med tillgängliga länkar i footern. Se [integritetskraven i projektplanen](PROJECT_PLAN.md#etapp-5--integritet-gdpr-cookies-och-användarvillkor).
- [ ] **Flerspråkighet (i18n):** Växla mellan svenska, polska och engelska.
- [x] **Dela recept och recepturval:** Delbara länkar, enhetens delningsfunktion och kopiering som reservlösning.

---

## Receptimport via länk (Lokal utveckling & Netlify)

I **Administration** finns funktionen **Importera via länk** som hämtar strukturerad receptdata (JSON-LD / `Schema.org/Recipe`) från externa receptlänkar som utkast att granska och anpassa.

### Automatiska taggförslag – verifierad import

Vid import matchas hela termer från `keywords`, `cookingMethod` och `suitableForDiet` mot det centrala taggregistret. Matchningen är skiftlägesoberoende och normaliserar mellanslag. Dubbletter tas bort och uttryckliga negativa tillagningsförslag har företräde vid motstridig metadata. Förslagen visas med textmarkeringen Förslag vid respektive checkbox. Samtliga taggval görs manuellt av administratören och förslagen hör endast till aktuellt importutkast.

Verifieringsstatus den 25 december 2026:

- 168/168 applikationstester godkända, inklusive sex nya tester av taggförslag. TypeScript, TypeScript-build, isolerat Vite-produktionsbygge och Git-whitespace godkända. Oxlint gav 0 fel och 7 befintliga varningar.
- 6/6 manuella importkontroller godkända med två receptutkast. Första importen föreslog Vegetariskt och Airfryer, andra importen endast Ugn. Checkboxarna var initialt avmarkerade, manuella val fungerade och förslagsmarkeringarna bevarades under redigering men försvann när utkastet förkastades. Inga förslag följde med till nästa utkast.
- Responsivitet på iPhone SE, iPad Mini och laptop samt tangentbordsnavigering, synligt fokus och markering med mellanslag godkända.

Verifieringen genomfördes med importutkast utan sparning i produktionsdatabasen. Taggförslagen återanvänder den tidigare verifierade taggväljarens sparflöde.

### Publik taggvisning och taggfiltrering – verifierad

Receptkort visar högst tre sparade taggar och receptdetaljsidan visar samtliga sparade taggar i det centrala registrets ordning. Tagglänkar öppnar motsvarande filtrerade recepturval. Receptkatalogen har en utfällbar taggsektion med 21 taggar i tre grupper och visar antalet valda taggar även när sektionen är stängd. Flera taggval kombineras med AND-logik tillsammans med befintliga sök- och filtervillkor. Valen hanteras med upprepade `tagg`-parametrar i URL:en.

Verifieringsstatus den 25 december 2026:

- 172/172 applikationstester godkända, inklusive fyra nya tester av taggparametrar, filtrering och receptvyer. TypeScript, TypeScript-build, isolerat Vite-produktionsbygge och Git-whitespace godkända. Oxlint gav 0 fel och 7 befintliga varningar.
- Manuella kontroller godkända på iPhone SE, iPad Mini och laptop. Öppen och stängd taggsektion, samtliga checkboxar, antal valda taggar, resultaträknare, omladdning, bakåt- och framåtnavigering, kombinerade filter, återställning, tomma resultat, tangentbordsnavigering och synligt fokus verifierades.
- 4/4 manuella kontroller med fyra syntetiska recept godkända i en separat lokal testmiljö. Ett recept med fyra taggar visade tre på kortet och fyra på detaljsidan. Ett recept utan taggar saknade taggsektion. Klick på Vegetariskt gav 2 av 4 recept, och kombinationen Vegetariskt och Ugn gav exakt 1 av 4 recept.
- Testmiljön använde en lokal Supabase-mock med blockerade externa anslutningar och skrivoperationer. Teckenkodningsavvikelsen i ett par syntetiska etiketter verifierades i själva mockdatan. Svenska etiketter i projektets register och taggvisningen var korrekta. Den tillfälliga testservern och dess separata cache är avvecklade.

Verifieringen är genomförd utan produktionsskrivningar. Paketet är slutgodkänt och pushat till GitHub med verifierad commit `e7f501a`.

### Publik paginering – verifierad receptkatalog

Hela receptsamlingen söks, filtreras och sorteras före klientbaserad paginering. Recept per sida kan väljas till 15 (standard), 30, 60 eller Alla. Sidnavigeringen ovanför och nedanför receptkorten är synkroniserad och döljs när endast en sida behövs. Resultaträknaren visar aktuellt intervall, antal matchande recept och vid filtrering även totalt antal recept. Sidnummer och sidstorlek delas genom URL-parametrarna `sida` och `sidstorlek`. Vid ändrad sökning, filtrering, sortering eller sidstorlek återgår urvalet till sida 1. Återställning av filter bevarar sidstorleken. Korrigering av ogiltigt sidnummer sker efter slutförd receptinläsning.

Gemensamma `Pagination`, `PageSizeSelect` och beräkningsfunktionerna i `pagination.ts` är förberedda för återanvändning i Admin. Taggsektionen kan även stängas med knappen Stäng taggar, som återför fokus till rubriken med bevarade taggval, filter och sidinställningar.

Verifieringsstatus den 26 december 2026:

- 179/179 applikationstester godkända, inklusive sju tillkommande pagineringstester och utökade kontroller av tomma urval, filterändringar, sidåterställning och stängknappens semantiska markup. TypeScript, TypeScript-build, isolerat Vite-produktionsbygge och Git-whitespace godkända. Oxlint gav 0 fel och 7 befintliga varningar.
- 6/6 manuella testmoment godkända med 200 syntetiska recept. Alla fyra sidstorlekarna, synkronisering av sidkontroller, scrollning, kombinerade taggfilter, återställning med bevarad sidstorlek, delning, omladdning och webbläsarhistorik verifierades.
- Responsivitet på iPhone SE, iPad Mini och laptop samt tangentbordsnavigering och synligt fokus godkända. Enhetlig kompakt dropdown med semibold etikett, förbättrade avstånd och knappen Stäng taggar godkändes manuellt på samtliga tre skärmstorlekar.
- Den isolerade lokala mockmiljön hade verifierad UTF-8-teckenkodning och spärrade produktionsanslutningar och skrivoperationer. Testservern på port 5174 och dess separata cache är avvecklade.

Verifieringen är genomförd utan produktionsskrivningar eller nya databasändringar. Paketet är slutgodkänt och pushat till GitHub med verifierad commit `786b835`.

### Förbättrad recepthantering i Admin – verifierad

Admin har ett lokalt sökfält med befintlig söklogik, kategorifilter med samtliga huvudkategorier och deterministisk svensk sortering (A–Ö, Ö–A, Nyast först och Äldst först). Nyast först är standard och datumordningen baseras på receptens skapandedatum. Hela samlingen söks, filtreras och sorteras före paginering. Den dynamiska totalräknaren bygger på befintligt recepttillstånd och uppdateras efter skapande och radering utan extra API-anrop. Filtrerat receptantal och aktuellt visningsintervall visas separat från totalantalet.

Admin återanvänder `Pagination`, `PageSizeSelect` och `pagination.ts` med synkroniserad paginering ovanför och nedanför tabellen och sidstorlekarna 15, 30, 60 och Alla. Listtillståndet bevaras i Admins överordnade vy när receptformuläret öppnas. Ändrade filter och sidstorlek återgår till sida 1. Återställ filter rensar sökning och kategori, återställer Nyast först och bevarar sidstorleken. Vid förändrat recepturval korrigeras utanförliggande sidnummer efter tillförlitlig receptinläsning. Befintliga formulär, sparflöden, import och recepttabellens horisontella scrollning bevaras.

Godkända UI- och UX-förbättringar:

- Responsiv filterpanel med bredare sökfält på laptop och samma versala filteretiketter, teckenstorlek, semibold stil, teckenavstånd och färg som Alla recept.
- Samma kompakta sidstorleksväljare med rundning och semibold etikett som i den publika katalogen. Resultaträknare och sidstorlek placeras till vänster och den lila, understrukna knappen Återställ filter till höger på laptop och iPad. På mobil ligger resultaträknaren på en egen rad ovanför sidstorleksväljaren och återställningsknappen, med naturlig radbrytning vid behov.
- Tomma filterresultat visas centrerat över listans bredd, med balanserat vertikalt utrymme, rundad streckad ram och naturlig radbrytning.
- Tillbaka till receptlistan har bevarad vänsterpil, placering och klickyta samt lila accentfärg, diskret hover och synligt fokus, utan synlig kant eller bakgrund i normaltillstånd. Befintlig navigering och hantering av osparade ändringar bevaras.

Verifieringsstatus den 26 december 2026:

- 187/187 applikationstester godkända, inklusive 8/8 nya Admin-tester. Skapandetestet verifierade att den renderade totalräknaren ökade från 200 till 201 efter bekräftad uppdatering av recepttillståndet. TypeScript, TypeScript-build, isolerat Vite-produktionsbygge och Git-whitespace godkända. Oxlint gav 0 fel och 7 befintliga varningar.
- 6/6 manuella testmoment godkända med 200 syntetiska recept, inklusive sökning, kategorier, samtliga sorteringsalternativ och sidstorlekar, synkroniserad paginering, filteråterställning och tomma resultat. Listtillståndet bevarades vid sparad och avbruten redigering. Sparad beskrivning verifierades genom återöppning av receptet.
- Radering av TEST 001 – Ärtpasta i den isolerade miljön gav totalantal 199 från 200 och 90 huvudrätter från 91. Sidnumret korrigerades från 7 till 6, med intervallet 76–90 av 90 recept och bevarad kategori, sortering och sidstorlek.
- Responsivitet på iPhone SE, iPad Mini och laptop, tangentbordsstöd, synligt fokus och samtliga UI- och UX-förbättringar är manuellt godkända.
- Den isolerade lokala mockmiljön hade verifierad UTF-8-teckenkodning, syntetisk administratör och blockerade produktionsanslutningar. Skrivningarna påverkade enbart mockens minne. Testservern på port 5174 och dess separata cache är avvecklade.

Verifieringen är genomförd utan produktionsskrivningar eller nya databasändringar. Paketet är slutgodkänt och pushat till GitHub med verifierad commit `b6a6c4b`. Admin-testerna körs med `node tests/etapp3-admin-list.test.mjs`.

### UX-förbättringar på receptdetaljsidan – verifierade

- Hela tillagningsstegets yta under Gör så här är klickbar, inklusive numrerad cirkel, instruktionstext, bakgrund och inre mellanrum. En sammanhängande semantisk `label` omger den befintliga checkboxen och instruktionen. Varje steg har en enda interaktiv kontroll, tillgänglig stegbeskrivning och synligt tangentbordsfokus. Markering och avmarkering bevarar grön bakgrund, bock, genomstruken text, stegräknare och befintligt tillstånd.
- Återställ portioner är högerjusterad och har lila accentfärg, understrykning, hover och synligt fokus enligt återställningskontrollerna i receptkatalogen. Portionsgruppen kan radbrytas naturligt vid begränsat utrymme. På iPad (det befintliga intervallet från 40 rem till under 860 px) ligger Ingredienser till vänster och den samlade portionsgruppen till höger med balanserade mellanrum. Godkänd mobil- och laptoplayout bevaras.
- Avmarkera alla bockade ingredienser och Avmarkera alla bockade steg använder samma lila accent- och hoverfärger som Återställ portioner, med bevarade dynamiska räknare, placering och tangentbordsstöd.
- Befintlig portionsberäkning, återställningsfunktioner, tillståndshantering och utskriftslayout bevaras.

Verifieringsstatus den 26 december 2026:

- 188/188 applikationstester godkända, inklusive 36/36 receptvytester. Det tillkommande testet verifierar en sammanhängande label per tillagningssteg, exakt en checkbox och tillgänglig instruktion. TypeScript, TypeScript-build, isolerat Vite-produktionsbygge och Git-whitespace godkända. Oxlint gav 0 fel och 7 befintliga varningar.
- Samtliga planerade manuella funktionella och visuella kontroller av tillagningssteg, återställningsknappar, responsivitet, tangentbordsstöd och utskriftslayout är godkända. Paketet verifierades utan produktionsskrivningar eller databasändringar.

Paketet är slutgodkänt och pushat till GitHub med verifierad commit `68a8cbf`.

### Etapp 3B – samlad slutverifiering

Slutverifiering den 26 december 2026. Samtliga planerade paket inom Etapp 3B och det kompletterande UX-paketet är genomförda, manuellt godkända, committade och pushade. Vid den samlade slutverifieringen var lokal main och origin/main synkroniserade på den tidigare verifierade GitHub-commiten `68a8cbf`, och arbetskatalogen var ren. De tidigare godkända testerna avser samma applikationskod och återanvändes därför i slutbedömningen.

| Område | Verifierat resultat |
| --- | --- |
| Kategorier och tillfällen | 15 huvudkategorier, 92 underkategorier och 13 tillfällen. Äldre klassificeringar och sparvärdet Sommarfest bevarade. |
| Recepttaggar och databas | 21 stabila tagg-ID:n. Krypterad backup och isolerad provåterställning godkända, 59/59 funktionella RLS- och RPC-tester av tidigare version, 16/16 migrationstester och 25/25 slutlägeskontroller i PostgreSQL 17.12. SQL79–84 och SQL86–88 godkända. SQL85 körd atomärt en gång. |
| Produktionsintegritet och API | 62/62 sammanfattningskontroller efter migrationen. PostgREST och 6/6 skrivskyddade frontendkontroller godkända. Det efterföljande avgränsade produktionsskrivtestet för taggväljaren avslutades med 6/6 godkända kontroller och SQL88 med 13/13 värden. Vid den senaste godkända datakontrollen fanns 15 ursprungliga recept, 6 privata källor, 0 föräldralösa källor, 15 tomma tagglistor och oförändrade ursprungliga datafingeravtryck. |
| Import och taggar | Taggväljare, tre kontroller av osparade taggändringar, 6/6 importkontroller och 4/4 positiva manuella taggkontroller i isolerad miljö. |
| Paginering och Admin | 6/6 manuella testmoment per paket med 200 syntetiska recept. Sökning, sortering, kombinerade filter, delbara urval, sidstorlekar, redigering, radering, sidkorrigering och dynamiska räknare godkända. |
| Receptdetaljer | Hela tillagningssteg klickbara, enhetliga återställningskontroller, portionslayout och utskriftskontroll godkända. |
| Slutliga tekniska kontroller | 188/188 applikationstester i åtta testfiler, inklusive 36/36 receptvytester och 8/8 Admin-tester. TypeScript, TypeScript-build, isolerat Vite-produktionsbygge och Git-whitespace godkända. Oxlint gav 0 fel och 7 befintliga varningar. |
| Responsivitet och tillgänglighet | Godkända manuella kontroller på mobil, iPad och laptop, inklusive tangentbordsstöd och synligt fokus. |
| Tillfälliga resurser | Den praktiska backupprocessen och den senare avgränsade schemaextraktionen är godkända och avvecklade. De separata frontendtestserverna på port 5174 och deras cacher är avvecklade. |

Kvarstående dokumenterade begränsningar och framtida uppgifter:

- Provåterställningen avsåg applikationsdatabasen med lokal Auth-simulering. Fullständig återställning av Supabases hanterade Auth- och Storage-tjänster återstår. Atomicitetstesterna för den återställda tidigare RPC-versionen verifierade avsiktliga fel i receptskrivningen. Testerna täckte därmed inte senare fel i källskrivningen. Den separata syntetiska migrationstestningen avsåg migrationsversionen och dess egen testmiljö. Begränsningarna kring swap, fysisk radering och separata Assuan-anslutningar finns i backupdokumentationen.
- Exakt historisk definitionsidentitet för DELETE före SQL81 kunde inte styrkas fullt ut, men dess funktionella överensstämmelse godkändes och SQL87:s kontrollsumma matchade SQL81. Vissa historiska applikationskontrollsummor saknades och den dokumenterade begränsningen accepterades. Det ursprungliga CREATE-anropet i det funktionella produktionstestet för taggväljaren fångades inte i Network; resultatet verifierades genom sparad data och återöppning.
- De tidigare ACL-observationerna om service_role och breda DEFAULT ACL-poster för postgres och supabase_admin kvarstår inför framtida databasobjekt. TRUNCATE begränsas inte av RLS. De verifierade effektiva API-behörigheterna och rollväxlingskontrollerna godkändes. Behörigheterna för nya objekt granskas separat vid framtida ändringar.
- De sju tidigare lintvarningarna avser Footer, Header, CategoryCarousel, FeaturedCarousel och de tre contextmodulerna. Inga nya lintfel eller varningar identifierades i Etapp 3B:s avslutande verifiering.
- Säkerhet för receptimport inför publik lansering (serverbaserad administratörsautentisering, anropsbegränsning och SSRF-skydd) återstår enligt den befintliga planen. Utökad tillgänglighetsverifiering, flerspråkighet och automatiserad backup tillhör kommande etapper. Integritetsgranskning, GDPR, cookies och användarvillkor inför offentlig publicering ingår i Etapp 5. Grundprincipen är att undvika onödig spårning, insamling av personuppgifter och besökarkonton.

Inga blockerande avvikelser har identifierats inom Etapp 3B:s godkända omfattning. Projektet är redo för separat planering och godkännande av Etapp 3D – Egna receptbilder och Supabase Storage. Slutverifieringen genomfördes med befintligt verifierat underlag, skrivskyddade lokala Git-kontroller och kontroll av tillfälliga testresurser. Ingen ny produktionskontroll eller produktionsskrivning behövdes. Gemensam dokumentationscheckpoint inväntar godkännande.

## Etapp 3D.1 – Storage och säkerhet

Serverbaserad bildvalidering och Storage-konfiguration är installerade i produktionen sedan 27 december 2026. `upload-recipe-image` är aktiv, version 1, med JWT-verifiering och moderna Supabase-nycklar. Den publika bucketen `recipe-images` har exakt 1 000 000 byte som storleksgräns, endast WebP och åtta verifierade policyer som spärrar klientstyrda skrivvägar.

| Verifiering | Godkänt resultat |
| --- | --- |
| Isolerade lokala Storage-tester och bildinnehåll | 28/28 och 5/5 |
| Lokal WebP-kompatibilitet | 19/19 |
| Lokal servervalidering och regressioner | 78/78 |
| Lokal paketering och moderna nycklar | Godkända, byteidentiskt lokalt ESZIP-paket |
| Produktionsförkontroll SQL89 | 20/20 sammanfattningskontroller |
| SQL90–91 | Åtta policyer, samtliga tio efterkontroller godkända |
| Produktionsavvisningar och CORS | 4/4 respektive 4/4 |
| Positiv produktionsuppladdning | En syntetisk WebP, 122 byte, 64 × 64 px, SHA-256 och publik hämtning godkända |
| Liståtkomst | Administratör hittade objektet, anonym API-listning gav noll objekt, simulerad obehörig autentiserad RLS-kontroll gav noll objekt |
| Avveckling av syntetiskt objekt | Exakt ett lyckat DELETE-anrop, noll kvarvarande objekt och receptreferenser, publik hämtning verifierat frånvarande |
| Slutlig Storage-integritet och receptintegritet | SQL91 10/10, SQL88 13/13, ursprungliga datafingeravtryck oförändrade |

Samtliga praktiska kontroller för 3D.1 är godkända inom den avgränsade omfattningen. Den temporära åtkomsttoken har återkallats och lokala installationsresurser avvecklats med verifierad oförändrad ursprunglig Docker-inventering (30 containrar, 12 avbildningar, 33 volymer och 8 nätverk). Det syntetiska objektet är avvecklat; 15 ursprungliga recept, 6 privata receptkällor och befintliga receptbilder är bevarade. Nästa paket är 3D.2 – Bildval och lokal optimering, efter separat godkännande av implementationen.

Se [installationsrapporten och återgångsplanen](supabase/storage/recipe-images-installation.md) samt [projektplanen](PROJECT_PLAN.md#etapp-3d--egna-receptbilder-och-supabase-storage).

## Etapp 3D.2 – Bildval och lokal optimering

Implementationen och den manuella verifieringen är godkända den 27 december 2026 inom testad omfattning. Administratören kan välja egna bilder direkt i receptformuläret. JPEG, PNG och WebP valideras lokalt med högst 20 000 000 byte och 50 megapixlar före fullständig avkodning. Bilden optimeras till WebP med 82 % kvalitet som utgångspunkt, högst 1 600 px per sida utan uppskalning och högst 1 000 000 byte. Målet 150–400 kB innebär ingen nedre storleksgräns. Proportioner, rotation och transparens bevaras; originalfilen lämnas orörd.

- Förhandsgranskning med originalstorlek, optimerad storlek, dimensioner och befintligt alt-textfält. Bildval kan bytas eller ångras, med svenska felmeddelanden och skydd mot försenade bearbetningar. Befintlig bildadress bevaras vid ångrat eller misslyckat bildval.
- Godkänd responsiv design med kompakta bildvalsknappar, bevarad rundning och fokusmarkering samt grön bock och kontrastanpassad grön text för statusen ”Bilden är optimerad.” Filinformation och förhandsgranskning behåller sin placering och typografi.

| Verifiering | Godkänt resultat |
| --- | --- |
| Automatiserade bildtester | 9/9, inklusive format, dimensions- och storleksgränser, animation, ICCP, metadata, avbrott och formulärmarkup. Samtliga kördes även efter slutliga designjusteringar. |
| Isolerade automatiserade Chrome-tester | 11/11, inklusive faktisk JPEG-, PNG- och WebP-konvertering, EXIF-rotation, bevarade bildproportioner, transparens i PNG och WebP, orört original, sparspärr, ångrat och misslyckat val samt ignorerad försenad bearbetning. |
| Relevanta befintliga regressionstester | 66/66 för receptformulär, import, taggar och Admin. |
| Tekniska kontroller | TypeScript och Vite-build godkända före de två slutliga designjusteringarna, med befintlig paketstorleksvarning. Slutlig lint och whitespace godkända. Oxlint gav 0 fel och 8 befintliga varningar; den åttonde avser en oanvänd ImageMagick-import i 3D.1:s testkod. |
| Manuella kontroller | Automatisk optimering, förhandsgranskning, filinformation, byte, ångra och inkompatibelt format. Responsivitet på iPhone SE, iPad Mini och laptop samt tangentbord, fokus och Enter godkända. Slutliga designjusteringar granskades både med och utan vald egen bild. |

Transparens och EXIF-rotation verifierades automatiserat med syntetiska bilder i Chrome. Den manuella verifieringen omfattar det godkända användarflödet och de angivna skärmstorlekarna. Den isolerade Admin-miljön använde syntetisk administratör, syntetiskt recept och spärrade produktionsanslutningar. Port 5174, separat Vite-cache och tillfälliga webbläsarprofiler är avvecklade. Servern på port 5173 är bevarad.

Inför 3D.3 kan den redan optimerade WebP-blobben från `useRecipeImageDraft` skickas till den verifierade `upload-recipe-image`-funktionen vid uttrycklig sparning. Återanvänd `recipeImageOptimization.ts`, befintlig formulärvalidering och 3D.1:s oförändrade WebP-parser. Integrera sparresultat och felhantering separat; en lokal förhandsgranskningsadress får aldrig sparas som receptets bildadress. I 3D.2 spärrades sparning så länge ett lokalt bildval var aktivt, och ångrat bildval återställde möjligheten att spara befintlig bildadress. Ingen uppladdning eller produktionsändring genomfördes i 3D.2. Lokal Git-checkpoint och push slutgodkändes på `84bff97`.

## Etapp 3D.3 – Uppladdning och receptsparning

Implementationen, isolerad verifiering och avgränsad funktionell produktionsverifiering är slutgodkända den 28 december 2026. Administratören använder den befintliga sparknappen för hela receptet. Formulärvalidering, färsk recept- och källkontroll samt eventuell dubblettkontroll föregår uppladdning. Den färdigoptimerade WebP-blobben skickas i ett avgränsat anrop till den befintliga `upload-recipe-image` med administratörens session och publishable key. Serverns bekräftade UUID-sökväg, publika bildadress, storlek och dimensioner kontrolleras innan befintligt RPC används. Lokal objekt-URL sparas aldrig som receptets bildadress. Vid nytt bildval kontrolleras hela det sparade receptet och relevant privat källa genom en efterföljande kontrollhämtning.

- Formulärinnehåll och lokal bildförhandsgranskning bevaras vid fel. En bekräftad uppladdning återanvänds endast för samma oförändrade blob och dimensioner. Osäker uppladdning upprepas aldrig automatiskt; en osäker receptskrivning spärrar vidare skrivning tills resultatet kontrollerats. Vid osäker CREATE används samma recept-ID och skapandetid vid ett uttryckligt tillåtet nytt försök. Hela det förväntade receptinnehållet, inklusive taggar, bildreferens och relevant privat receptkälla, jämförs vid kontrollhämtning. Samtliga bild- och formulärkontroller behåller sin godkända design, och svenska statusmeddelanden visas under de olika sparfaserna.
- Befintligt lokalt skrivlås och valfria Web Locks skyddar samtidiga sparningar där stödet finns. Färsk recept- och källkontroll upptäcker observerade konflikter före skrivning. RPC saknar atomisk villkorad versionskontroll; redigeringar från olika origin, webbläsare eller enheter kan fortfarande konkurrera mellan kontroll och skrivning. Ingen fysisk bildrensning genomförs i 3D.3.

| Verifiering | Godkänt resultat |
| --- | --- |
| Nya automatiserade sparflödestester | 23/23, inklusive säker uppladdning, felhantering, samma-bild-återanvändning, fullständig kontrollhämtning, privat källa och samtidighet. |
| Befintliga relevanta regressionstester | 75/75, inklusive 9/9 bildoptimeringstester. |
| Funktionella Chrome-kontroller | 8/8 med lokalt simulerade API-svar, inklusive sparning, återöppning, avvisad RPC, återanvändning av uppladdad bild och osäkert RPC-svar. |
| Manuella isolerade kontroller | 7/7, inklusive CREATE, UPDATE, sparning utan nytt bildval, felhantering, osäkert sparresultat samt mobil, iPad, laptop och tangentbordsnavigering. |
| Tekniska kontroller | TypeScript, Vite-build och whitespace godkända. Oxlint 0 fel och 8 befintliga varningar; befintlig Vite-paketstorleksvarning. |
| Funktionell produktionsverifiering | Exakt en WebP-uppladdning, CREATE och UPDATE med HTTP 200. UPDATE av beskrivning bevarade bildreferensen och utförde ingen ytterligare bilduppladdning. |
| Identitetskontroller och avveckling av testrecept | SQL94 och SQL94A godkända efter korrigering av felskrivet recept-ID. DELETE gav HTTP 200 med exakt verifierat ID. |
| Slutlig receptintegritet | SQL88 13/13, 15 ursprungliga recept, 6 privata källor och båda tidigare SHA-256-fingeravtrycken oförändrade. |

### Registrerat syntetiskt bildobjekt inför 3D.4

| Egenskap | Registrerat värde |
| --- | --- |
| Testreceptets ID (borttaget) | `c2f5e98b-c92b-43a0-9ef0-c31eb3b0d8c5` |
| Storage-ID | `1267aaac-2fe8-41e2-8b58-0dd144c194c1` |
| Bucket | `recipe-images` |
| Objektsökväg | `recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp` |
| Storlek | 82 byte |
| Dimensioner | 2 × 2 px |
| MIME-typ | `image/webp` |

SQL94 identifierade exakt ett objekt i bucketen och en receptreferens före receptets borttagning. SQL94A verifierade korrekt recept-ID, titel och frånvaro av privat källa efter att en felaktig bokstav i SQL94:s recept-ID korrigerats. Det identifierade testreceptet har därefter raderats och SQL88 bekräftar bevarade ursprungliga data. Bildobjektet behålls avsiktligt. Aktuell objektidentitet och referensstatus kontrolleras på nytt inför eventuell godkänd fysisk rensning i 3D.4. Bildbyte med ny uppladdning, negativa fall och osäkra RPC-resultat är verifierade i isolerad miljö. Produktionsverifieringen omfattar CREATE med ny bild och UPDATE utan nytt bildval.

Den temporära isolerade testmiljön på port 5174, separat Vite-cache, testskript och webbläsarprofil är avvecklade. Port 5173 är verifierat bevarad. Servervalideringen från 3D.1 och produktionspolicyerna är oförändrade. Inga nya beroenden eller fysisk bildborttagning. Lokal Git-checkpoint och push slutgodkändes på `184574e`.

## Tillbaka till receptlistan – verifierad UX-förbättring

Det separata UX-paketet mellan 3D.3 och 3D.4 är manuellt och automatiserat verifierat den 28 december 2026. Receptdetaljsidan har en semantisk tillbaka-länk med vänsterpil, diskret lila accentfärg, synligt fokus och samma uppträdande som motsvarande Admin-navigering. Länken ligger till höger om brödsmulorna på laptop och iPad när utrymmet räcker, och på en egen högerjusterad rad på mobil. Recepttitel, beskrivning, receptåtgärder och utskriftslayout bevaras; tillbaka-länken döljs vid utskrift.

- Återgång till katalogen bevarar hela URL-baserade recepturvalet med sökning, kategori, underkategori, tillfälle, svårighetsgrad, taggar, sortering, sidstorlek och sidnummer. Favoritlistan har länktexten Tillbaka till favoriter. Startsidan och direktbesök leder till Alla recept; globala sökförslag utanför katalogen leder till sökningens recepturval. Kategori- och tillfällesingångar via katalogen återställer motsvarande filtrerade urval.
- [Navigeringshjälpen](src/utils/recipeReturnNavigation.ts) kontrollerar att återgångsmålet är en tillåten intern receptlista. Webbläsarhistoriken används när föregående adress kan verifieras via Navigation API. I webbläsare där adressen inte kan verifieras används en säker intern länk och befintlig scrollåterställning med tidigare historiknyckel när positionen finns tillgänglig. Inga nya lagringsnycklar, API-anrop eller beroenden. Delningsfunktion och receptets direkta URL bevaras.

| Verifiering | Godkänt resultat |
| --- | --- |
| Riktade automatiserade tester | 98/98, inklusive fyra tillkommande kontroller av återgångsmål och scrollåterställning. |
| Funktionella Chrome-kontroller | 11/11, inklusive fullständig katalog-URL, sida 2, återställd historikpost och scrollposition, favoritlista, startsida, global sökning och direktbesök. |
| Responsiva placeringskontroller och utskrift | 3/3 automatiserade placeringskontroller vid 1440, 768 och 375 px samt verifierat dold länk vid utskrift. |
| Manuella kontroller | 6/6, inklusive bevarat recepturval och scrollning, responsiv placering på laptop, iPad Mini och iPhone SE, favoritlista, direktbesök, tangentbordsnavigering och synligt fokus. |
| Tekniska kontroller | TypeScript, Vite-build och whitespace godkända. Oxlint 0 fel och 8 befintliga varningar; befintlig Vite-paketstorleksvarning. |

**Separat mindre Adminjustering:** Samtliga sex kolumnrubriker Recept, Kategori, Tid, Portioner, Utvalt och Åtgärder vänsterjusteras genom `text-align: start` i `AdminPage.module.css`. Befintlig gemensam cellpadding, kolumnbredder, radavstånd, knappar och horisontell scroll bevaras. Visuellt godkänd och whitespacekontrollerad efter de automatiserade kontrollerna av tillbaka-länken. Justeringen ingår i en egen commit.

Den isolerade testmiljön med 200 syntetiska recept på port 5174, separat Vite-cache, testskript och tillfälliga webbläsarprofiler är avvecklad. Port 5173 är verifierat bevarad. Ingen produktionskontroll eller produktionsändring genomfördes. Lokal Git-checkpoint inväntar godkännande; därefter planeras 3D.4 separat.

## Etapp 3D.4 – Bildbyte, borttagning och överblivna bilder

Lokal implementation och manuell verifiering godkända den 28 december 2026. Receptformuläret har en gemensam sparknapp, neutral reservbild och möjlighet att ångra både ursprunglig bildadress och alt-text. Bildhantering i Admin visar hela inventeringens antal och storlek, miniatyrbilder, receptlänkar, statusfärger, serverberäknad skyddstid och granskningsinformation. Statusfilter och synkroniserad paginering med 15, 30, 60 eller Alla återanvänder katalogens komponenter. Övre och nedre tillbaka-länkar bevarar Admins recepturval. Uppdatera bildlistan är högerjusterad bredvid statusfiltret på iPad och laptop och på en separat rad på mobil.

- 65/65 riktade applikations- och HTTP-tester, 32/32 isolerade PostgreSQL 17.12-kontroller, 10/10 riktade migrations- och återgångskontroller samt 7/7 lokala ESZIP-smoketester med faktisk WebP-avkodning och simulerade API-gränser.
- 6/6 manuella testmoment godkända, inklusive bildbyte, ångra, rensning, responsivitet och tangentbordsstöd. Syntetisk rensning gav 65 → 64 bilder, 2 använda och 63 → 62 överblivna. Samtliga efterföljande designjusteringar är godkända.
- Beständig serverreservation, 24 timmars skyddstid, färsk referens- och identitetskontroll, spärrad återanvändning av sökvägar samt kontrollerad återhämtning vid osäkra resultat. Befintliga recept-RPC-definitioner och Storage-policyer bevaras. Enbart verifierade egna Storage-bilder omfattas av fysisk rensning.
- Lokal Edge Runtime-paketering med tidigare låst Magick WASM och CLI 3.8.0 är verifierad för båda funktionerna. SQL95/97 provkördes isolerat med 35/35 godkända kontroller. Produktionsmigrationen SQL96 och SQL97 är godkända, med fyra oförändrade referensfingeravtryck. PostgREST-verifieringen gav HTTP 200 med modern servernyckel. Båda Edge Functions har installerats och verifierats: `upload-recipe-image` version 2 och `manage-recipe-images` version 1, med JWT-verifiering. Den temporära PAT-token återkallades. Den avgränsade funktionella produktionsverifieringen godkändes 8/8 den 29 december 2026, inklusive faktisk inventering, negativa autentiserings- och valideringskontroller samt publik bildhämtning.
- Efter verifierad skyddstid och SQL98 raderades exakt det tidigare registrerade syntetiska 82-byte-objektet via Admin med en enda bekräftelse. HTTP 200, `deleted: true`, tom inventering och noll lagringsutrymme. SQL99 godkänd med permanent spärrad sökväg i det interna registret. Publik GET verifierade frånvaro (HTTP 400 med underliggande Storage-status 404). Slutlig SQL91 10/10 och SQL88 13/13: tom bucket, åtta oförändrade policyer, 15 ursprungliga recept, 6 privata källor, 0 föräldralösa källor, 15 tomma tagglistor och båda ursprungliga datafingeravtrycken oförändrade.
- Manuell produktionskontroll av Bildhantering godkänd före och efter skyddstidens slut och efter rensningen. Den avgränsade testmiljön, tillfälliga verifierings- och installationskataloger samt enbart de tillkommande Docker-resurserna är avvecklade. Ursprunglig Docker-inventering 30 containrar, 12 avbildningar, 33 volymer och 8 nätverk är verifierat bevarad. Befintlig ordinarie utvecklingsmiljö berördes inte.

Se [tekniskt installations- och verifieringsunderlag](supabase/storage/recipe-image-lifecycle.md) för pakethashar, behörigheter, återgång vid installationsfel och dokumenterade verifieringsgränser. **Status:** samtliga planerade lokala och produktionskontroller i 3D.4 är verifierade inom godkänd omfattning den 29 december 2026. Positiv ny uppladdning med version 2 verifierades lokalt i det faktiska ESZIP-paketet; ingen ny produktionsbild eller separat obehörig Auth-användare skapades för 3D.4. Git-checkpoint och push är slutgodkända på `5db137c`.

## Etapp 3D.4B – Utökade sätt att lägga till receptbilder

Implementation och manuell verifiering godkända den 31 december 2026. Admin stöder inklistring av kopierad bild med Ctrl + V eller ⌘ + V, knappen Klistra in bild där säker urklippsläsning stöds och dra och släpp över hela bildområdet, inklusive båda förhandsgranskningarna. Vid dragning markeras området diskret. Bilddata går genom samma lokala validering, WebP-optimering, filinformation och bildutkast som filväljaren. Sparflödet från 3D.3 och säkerhetsreglerna från 3D.1–3D.4 återanvänds utan nya server- eller databasändringar.

- Befintlig filväljare, Bild-URL och textinklistrning är bevarade. Bildadresser från urklipp hanteras i Bild-URL. Flera samtidiga bildfiler, ogiltiga format och nekad urklippsåtkomst ger svensk återkoppling. Ett nyare bildval eller ångrad bearbetning förhindrar att ett försenat urklippsresultat skriver över bildutkastet.
- Hjälptexten beskriver de tre sätten att välja bild. Ångra bildändring återställer ursprunglig bildadress och alt-text. Vid laddningsfel visas lokal neutral reservbild med tallrik och bestick och tillgänglig alternativtext; formulärets Bild-URL och alt-text bevaras. En ändrad bildadress får ett nytt laddningsförsök.
- Automatiserade kontroller: ursprungligen 5/5 nya funktionstester, 44/44 regressionstester och 6/6 isolerade webbläsarkontroller. Efter utökat släppområde godkändes 39/39 riktade tester och 5/5 webbläsarkontroller. Efter reservbildsjusteringen godkändes 6/6 riktade tester och samtliga webbläsarkontroller av blockerad bild, ångra, bevarad adress och alt-text samt ny bildadress. Testomgångarna överlappar. TypeScript, lint och whitespace godkändes efter justeringarna (åtta befintliga lintvarningar). Vite-build godkändes i den ursprungliga implementationskontrollen med befintlig storleksvarning.
- Manuell verifiering: samtliga godkända bildval, förhandsgranskning, filinformation, ångra, reservbild, hjälptext, textinklistrning, Bild-URL, responsivitet på iPhone SE, iPad Mini och laptop samt tangentbordsnavigation och synligt fokus. Inaktiverad underkategori hoppas korrekt över vid Tab. De första testerna utfördes på port 5173 utan receptsparning; kompletterande tester utfördes isolerat på port 5174. Ingen produktionsuppladdning eller receptskrivning. Isolerad testserver och dess separata cache är avvecklade; ordinarie utvecklingsmiljö berördes inte.
- Urklippsläsning kräver webbläsarstöd, säker kontext och användarens behörighet. Tillgängliga bildrepresentationer varierar mellan webbläsare och operativsystem. Responsiv emulering verifierar layout och tangentbordsstöd; faktisk urklippsåtkomst på fysiska iOS/Safari- och Android/Chrome-enheter återstår att bekräfta. Filväljaren finns kvar som reservlösning. Se [MDN Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API) och [WebKit Async Clipboard API](https://webkit.org/blog/10855/async-clipboard-api/).

**Status:** 3D.4B är verifierad inom godkänd omfattning. Lokal Git-checkpoint och push är slutgodkända på `9913934`.

## Etapp 3D.5 – Samlad slutverifiering

Slutverifiering genomförd den 31 december 2026 mot den synkroniserade applikationsversionen `9913934`. Samtliga sex paket i Etapp 3D är verifierade inom den tidigare godkända omfattningen. Genomgången återanvänder dokumenterade isolerade tester, produktionsresultat och manuella godkännanden; den tekniska slutkontrollen kördes samlat på hela den aktuella applikationen.

| Paket | Verifierad funktion och underlag |
|---|---|
| 3D.1 | Publik bucket med exakt 1 000 000 byte och enbart WebP, begränsade behörigheter, serverautentisering före bildbearbetning, strikt strukturvalidering och fullständig avkodning. Isolerad Storage-verifiering 28/28 och fem innehållsundersökningar, Edge-kompatibilitet 19/19, server- och Storage-regressioner 78/78 samt godkänd produktionsinstallation, positiv syntetisk uppladdning och byteintegritet, listning, avvisningsfall och rensning. |
| 3D.2 | JPEG/PNG/WebP, 20 MB och 50 megapixlar före avkodning, statisk WebP högst 1 600 px och 1 MB, proportioner, rotation, transparens och sRGB/ICCP-normalisering. Lokal förhandsgranskning och filinformation, ångra och bevarad originalfil. Tidigare 9/9 optimeringstester, 11/11 syntetiska Chrome-kontroller och godkänd manuell verifiering. |
| 3D.3 | En gemensam sparknapp, validering före uppladdning, bevarade bildutkast och privat källa, verifierat RPC-resultat, återanvändning av bekräftad identisk uppladdning samt spärr mot osäkra automatiska omkörningar. Tidigare 23/23 sparflödestester, 8/8 Chrome-kontroller och 7/7 manuella moment. Positiv CREATE och UPDATE i produktion godkända med exakt en bilduppladdning; syntetiskt recept borttaget. |
| 3D.4 | Bildbyte, reservbild och ångra, bildinventering, status, paginering och kontrollerad fysisk rensning. Beständiga serverreservationer, referensskydd, 24 timmars skyddstid och återhämtningsmekanismer. Tidigare 65/65 applikations-/HTTP-tester, 32/32 PostgreSQL-kontroller, 10/10 installationskontroller, 35/35 SQL95/97-kontroller, 7/7 paketsmoketester och 6/6 manuella moment. Godkänd produktionsmigration, funktionsinstallation, 8/8 funktionella produktionskontroller och exakt en verifierad syntetisk bildrensning via Admin. |
| 3D.4B | Urklipp, filväljare, dra och släpp över hela bildområdet, tydlig hjälptext, neutral reservbild vid laddningsfel med bevarad Bild-URL, samt responsivitet och fokus. Manuellt slutgodkänt; riktade automatiserade och isolerade webbläsarkontroller godkända. |
| 3D.5 | Samlad kravuppföljning, tekniska regressioner och slutdokumentation enligt nedan. |

### Aktuell teknisk slutkontroll

- En samlad lokal körning av samtliga elva applikationstestsfiler och de två isolerade HTTP-handler-testsfilerna: Node-testkörningen rapporterade 186/186 godkända poster (inklusive två övergripande skriptposter för Etapp 1 och 2), 0 fel, avbrott eller överhoppade tester. Etapp 1 och 2 rapporterade dessutom 28/28 respektive 43/43 egna delkontroller inom dessa skript, motsvarande sammanlagt 255 godkända enskilda fall när skriptposterna ersätts med delkontrollerna. Ingen summering med historiska överlappande testomgångar.
- `npm run build` genomförde TypeScript (`tsc -b`) och Vite-build framgångsrikt. Vite rapporterade den befintliga varningen för ett större JS-paket (677,97 kB före gzip, 197,69 kB gzip). `npm run lint` passerade med 0 fel och samma 8 tidigare dokumenterade varningar. Whitespacekontroll godkänd.
- De nya klientfunktionerna från 3D.4B har inga ändringar i `supabase/` eller `tests/storage/` jämfört med verifierade 3D.4 på `5db137c`. Applikations-, test- och serverfilerna är oförändrade från startversionen `9913934`. Inga nya beroenden eller produktionsändringar behövdes i 3D.5.

### Återanvänd verifierad produktionsreferens

Den senast godkända produktionskontrollen från 3D.4 (29 december 2026) bekräftade `upload-recipe-image` version 2 och `manage-recipe-images` version 1 med JWT-verifiering. SQL97 bekräftade de fyra oförändrade referensfingeravtrycken för tidigare policyer, tabell- och kolumnbehörigheter samt recept-RPC. Efter godkänd rensning bekräftade SQL99 och publik bildfrånvaro att det syntetiska objektet var borttaget och dess sökväg förblev spärrad. SQL91 godkänd 10/10 med tom bucket och åtta oförändrade policyer; SQL88 godkänd 13/13 med 15 recept, 6 privata källor, 0 föräldralösa källor och 15 tomma tagglistor. Båda datafingeravtrycken matchade ursprungsreferensen exakt. Detta är tidigare verifierade värden, återanvända utan ny produktionskontakt.

### Kvarstående dokumenterade begränsningar och nästa etapp

- Faktisk urklippsåtkomst på fysiska iOS/Safari- och Android/Chrome-enheter återstår att bekräfta. Filväljaren fungerar som reservlösning. Tidigare godkända manuella kontroller omfattar responsivitet på iPhone SE, iPad Mini och laptop samt tillgängliga kontroller och tangentbordsstöd.
- Publik bild-URL kan vara åtkomlig före bekräftad receptsparning. Uppladdning och receptskrivning är separata operationer; skyddade överblivna bilder hanteras via bildinventering och verifierad rensning. Automatiserad fysisk rensning ingår inte. Samtidiga redigeringar av övriga receptfält från olika origin, webbläsare eller enheter kan fortfarande konkurrera; serverreservationsskyddet gäller egna bildreferenser och fysisk rensning. Externa omdirigeringar kan inte verifieras av databasen. Privilegierade Dashboard- och servernyckelåtgärder kräver separat samordning.
- Positiv uppladdning med version 2 och ett faktiskt annat autentiserat konto verifierades inom avgränsade lokala tester; i produktion används den dokumenterade verifieringen av syntetisk bild, simulerad obehörig identitet och faktiska avvisningsfall. Den hostade runtimeversionen och det installerade paketets byteidentitet har inte fastställts separat. Fortsatt bevakning av säkerhetsuppdateringar för Magick WASM, ImageMagick, libwebp och övriga beroenden krävs enligt tidigare granskning.
- Etapp 5 ska komplettera den automatiserade krypterade receptbackupen med separat backup av egna Storage-bilder och metadata, konsekvent manifest med sökväg, storlek, MIME-typ och SHA-256, samt verifierad koppling till recept och säker återställning av livscykelregistrens beständiga spärrar och eventuella väntande reservationer. Befintliga krav på schemaläggning, versionshistorik, oberoende lagringsplats, återställningskontroller, avisering och Admin-status kvarstår. Ingen automatiserad bildbackup eller ny provåterställning ingår i denna slutverifiering.

**Status:** 3D.5 har passerat samtliga planerade slutkontroller. Projektägaren har slutgodkänt Etapp 3D, inklusive dokumentationscheckpoint och push på `2203b01` den 31 december 2026. Därefter genomfördes Etapp 3C.

## Etapp 3C – Timer och förbättrad matlagningsupplevelse

Samtliga elva krav och den gemensamma dialogdesignen är manuellt och automatiserat verifierade inom godkänd omfattning den 1 januari 2027.

- Minimalistisk timersektion under ingredienserna med tillgängligt namn, en centrerad oval + Ny timer-knapp och separata kompakta timerkort. Tomt läge återkommer när sista timern tas bort. Manuell timer börjar på fem minuter utan automatisk start; tiden justeras individuellt med plus och minus, inklusive under pågående eller pausad nedräkning.
- Regelbaserad svensk tidstolkning av sekunder, minuter, timmar, decimaler, intervall och sammansatta tider. Automatiska timerknappar visas under instruktioner för identifierade relevanta tillagnings- och väntemoment om minst fem minuter; intervall börjar på lägre värdet. Originaltext och checklistefunktion bevaras. Start från ett receptsteg skapar en direktstartad timer med koppling till steget, utan oavsiktliga dubbletter.
- Samtidiga individuella timers med HH:MM:SS, tabulära siffror, förloppsindikator, Starta/Pausa, Återställ till inställd starttid, Klar! och Ta bort med bekräftelsedialog. Kompakta lila kontroller och grön huvudknapp, 2 px visuell vertikal knapp-padding och utökade tryckytor på pekskärmar. Nedräkningen baseras på sluttid och uppdateras efter flikbyte.
- Tyst nedräkning och en enda avslutningssignal med tre mjuka toner under knappt en sekund, inklusive när en pågående timer justeras till noll. Borttagning av en timer förhindrar senare signal från den timern; övriga timers fortsätter.
- Gemensam dialogdesign med 16 px vertikal och 24 px horisontell padding, cirka 8 px avstånd och ovala knappar med 4 px vertikal padding samt större tryckytor. ConfirmDialog används även vid favoritrensning. Delningsdialogerna använder samma mått. Normala och destruktiva åtgärder behåller sina färger och befintliga funktioner. Fokusfälla, Escape, återställning av fokus, bekräftelse och avbryt har bevarats.

| Verifiering | Godkänt resultat |
|---|---|
| Aktuell samlad lokal slutkontroll | 174/174 Node-poster över tolv applikationstestsfiler, inklusive Etapp 1 och 2:s skriptposter med 28/28 respektive 43/43 delkontroller. Detta motsvarar 243/243 enskilda applikationstestfall. |
| Teknik | TypeScript och Vite-build godkända (`npm run build`); lint 0 fel och 8 befintliga varningar; whitespace godkänd. Befintlig paketstorleksvarning från Vite (688,74 kB före gzip, 201,55 kB gzip). |
| Tidigare riktade tester | 50/50 Node-tester och 12/12 isolerade webbläsarkontroller initialt, 15/15 och 10/10 efter minimalistisk design och förslagsfilter, 13/13 och 8/8 efter knapp- och ljudjustering, 8/8 och 11/11 efter gemensam dialogdesign. Omgångarna överlappar; resultaten summeras inte. |
| Manuell verifiering | Alla elva timerkrav och gemensam dialogdesign godkända, inklusive flikbyte, faktiskt ljud, samtidig nedräkning, manuell justering, progress, dialoger, tangentbordsnavigation, fokus och utskriftsförhandsgranskning. Laptop, iPad Mini och iPhone SE granskade i webbläsarens responsiva testmiljö. |

Tidigare godkända server- och produktionsresultat från Etapp 3D återanvänds. Inga databas-, Storage-, serverfunktions- eller produktionsändringar och inget nytt beroende. Den syntetiska testmiljön på port 5174, separat Vite-cache och tillfälliga webbläsarprofiler är avvecklade. Port 5173 har lämnats orörd.

**Dokumenterade begränsningar:** regelbaserade tidförslag omfattar tydliga tillagnings- och väntemoment, med manuell timer som reservväg. Tiden begränsas till 99:59:59. Timers finns under receptsidans livslängd; omladdning eller navigering bort från receptet avslutar den lokala timerhanteringen. Webbläsare och operativsystem kan fördröja eller blockera ljud i bakgrund, vid låst skärm eller viloläge. Responsiv emulering och isolerade webbläsartester verifierar inte fysisk iOS-/Android-hårdvara eller låst skärm separat. Den tidigare ljudobservationen identifierades manuellt som en annan timer på datorn.

**Status:** Etapp 3C är färdigimplementerad och samtliga slutkontroller godkända inom testad omfattning. Paket 3C.1 redovisas nedan.

## Etapp 3C.1 – Tips och praktiska matlagningsråd

Ett frivilligt tipsfält för tillagningsknep, alternativa ingredienser, förvaring och infrysning har införts i Admin och på receptdetaljsidan. Tips är separat från Serveringstips och privata receptkällor. I Admin visas sektionsrubriken **6. Tips (Valfritt)** och etiketten **TIPS**. Tipstextens radbrytningar bevaras. Den temaanpassade gröna tipssektionen är kompakt, har glödlampsikon och plus/minus, är öppen från början och kan fällas ihop med mus eller tangentbord. Tomma tipsfält visas inte. Utskriften inkluderar hela tipstexten oavsett öppet eller ihopfällt läge.

Den additiva produktionsmigrationen [20270101120000_add_recipe_tips.sql](supabase/migrations/20270101120000_add_recipe_tips.sql) lägger till en nullable textkolumn och uppdaterar befintliga CREATE-/UPDATE-RPC:er med serverbaserad validering. Utelämnat tipsfält vid UPDATE bevarar tidigare värde; null eller blank text rensar det. Receptimporten läser uttryckliga praktiska tips försiktigt med bevarade Serveringstips och separata källor.

| Verifiering | Resultat |
| --- | --- |
| Automatiserade applikations- och regressionstester | 158/158 enskilda fall, inklusive 6 nya tipstester |
| Isolerad PostgreSQL 17.12 | 20/20, inklusive atomisk återgång och bevarade bildregister |
| Manuella isolerade kontroller | 5/5, inklusive redigering, sparning, rensning, import, utskrift, mörkt tema, mobil, iPad, laptop och tangentbordsstöd |
| Riktad Adminrubrik och etikett | Godkänd |
| TypeScript, Vite-build och whitespace | Godkända; befintlig paketstorleksvarning |
| Lint | 0 fel, 8 befintliga varningar |
| SQL88, SQL100 och krypterad SQL101-export | 13/13, 22/22 och 4/4 tidigare säkerhetsfingeravtryck samt byteexakt verifierad registermetadata 3/3 |
| SQL102, SQL103, SQL103A och SQL104 | Migration godkänd; 31/31 sammanfattningskontroller, 3/3 nya/installerade RPC-funktionskroppar, 3/3 ACL-/policyfingeravtryck, 3/3 livscykelfingeravtryck, exakt historisk RPC-hash efter CRLF-diagnostik samt 13/13 dataintegritetskontroller |

Produktionsresultaten den 1 januari 2027 bekräftar 15 ursprungliga recept och 6 privata receptkällor, 0 föräldralösa källor och båda ursprungliga datafingeravtrycken oförändrade. Alla 15 tipsfält är NULL, 15 tagglistor är tomma, bucketen är tom och den permanent spärrade bildsökvägen är bevarad. Den avgränsade AES256-krypterade metadataexporten är verifierad och förvaras utanför Git. SQL103A förklarade den avvikande historiska rekonstruktionshashen genom CRLF i alla tre tidigare RPC-funktionskroppar. Fullständigt [återställningsunderlag och verifieringsrapport](supabase/storage/recipe-tips-recovery.md) bevaras inför Etapp 5.

Produktionsverifieringen omfattar migrationen och skrivskyddade kontroller; funktionella sparflöden är testade isolerat med syntetiska data. Inga separata produktionsskrivningar med tips eller offentlig publicering ingår. Fullständig automatiserad backup och provåterställning återstår till Etapp 5. Isolerad testmiljö på port 5174 och egen Vite-cache är avvecklade, medan port 5173 är bevarad. Samtliga isolerade Docker- och GnuPG-resurser avvecklades enligt respektive kontroll.

**Status:** Etapp 3C.1 är verifierad inom godkänd omfattning och SQL104:s fullständiga JSON-resultat har jämförts exakt mot SQL88 (13/13). Slutrapport, Git-checkpoint och push är godkända av projektägaren. Paket 3C.2 redovisas nedan.

## Etapp 3C.2 – Kompakta avslutade tillagningssteg

Avslutade tillagningssteg fälls ihop till en kompakt rad med grön bock, stegnummer och en mjuk toning från befintlig bakgrundsfärg till receptkortets yta. Klick eller tangentbord återöppnar steget, medan Avmarkera alla återöppnar samtliga steg och stegräknaren uppdateras. Befintliga checkboxar och timerhantering återanvänds. Startade timers fortsätter när steget är ihopfällt. Oavslutade steg behåller sin design, och utskriften visar alla instruktioner i sin helhet med interaktiva kontroller dolda.

| Verifiering den 2 januari 2027 | Resultat |
| --- | --- |
| Riktade automatiserade Chrome-kontroller | 11/11 godkända, inklusive timer, tangentbord, utskrift, responsivitet och tema |
| Riktade applikationsregressionstester | 5/5 godkända |
| Manuella kontroller | 4/4 godkända, inklusive design, ihopfällning, återöppning, stegräknare, Avmarkera alla, timers, tangentbord, utskrift, mobil, iPad, laptop samt ljust och mörkt tema |
| TypeScript, Vite-build och whitespace | Godkända; befintlig paketstorleksvarning |
| Lint | 0 fel, 8 befintliga varningar |

Webbläsartesterna genomfördes mot den befintliga isolerade syntetiska timermiljön på port 5174, med blockerade produktionsanslutningar. Separata temporära Chrome-profiler, testserver och dess Vite-cache är avvecklade. Port 5173 är bevarad. Inga databasändringar eller produktionskontroller ingick.

**Status:** Etapp 3C.2 är verifierad inom godkänd omfattning. Slutrapport och Git-checkpoint inväntar projektägarens godkännande. Nästa paket är [3C.3 – Ingredienser per tillagningssteg](PROJECT_PLAN.md#etapp-3c3--ingredienser-per-tillagningssteg-planerat).

### Starta lokalt med receptimport
```bash
npm install
npm run dev
```
Under `npm run dev` hanteras `POST /api/import-recipe` automatiskt av en inbyggd Vite-middleware som delar importlogik (`server/importRecipeCore.ts`) med Netlify-funktionen (`netlify/functions/import-recipe.ts`).

### Säkerhet som återstår innan publik lansering
Receptimporten är förberedd för **Netlify Functions** (`netlify.toml`) och är avsedd för lokal testning. Före publik driftsättning återstår följande säkerhetskrav.

- Verifiera administratörens Supabase-session och behörighet på servern.
- Begränsa anropsfrekvensen till importtjänsten (rate limiting).
- Kvalitetssäkra SSRF-skyddet på servern, inklusive validering vid varje omdirigering. Klientens URL-validering kontrollerar format och vissa lokala adresser.

## Tester för Etapp 1 och 2

Kör från projektroten med projektets beroenden installerade.

```bash
node tests/etapp1.test.mjs
node tests/etapp2.test.mjs
```

Testerna använder syntetiska testdata och simulerade API-svar. De utför inga anrop till den riktiga Supabase-databasen eller till externa receptwebbplatser. Manuella webbläsar- och tillgänglighetstester behövs fortfarande, bland annat för fokus, tangentbord, skärmläsare och layout.

## Författare

**Kinga Szayer**  
E-post: [kingaszayer@gmail.com](mailto:kingaszayer@gmail.com)  
GitHub: [KingaSzayer-Iths](https://github.com/KingaSzayer-Iths/kingas-kitchen)
