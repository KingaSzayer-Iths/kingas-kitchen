# KINGAS KITCHEN – Projektbeskrivning och utvecklingsplan

## 1. Projektöversikt

**Projektnamn:** Kingas Kitchen  
**Projekttyp:** Personlig receptwebbplats / digital receptbok  
**Språk:** Svenska  
**Teknik:** React, TypeScript, JavaScript, Vite, React Router och CSS Modules  
**Design:** Modern, varm, stilren och responsiv med mjuka pastellfärger  
**Utvecklingsmetod:** Mobile first, komponentbaserad utveckling och stegvis implementation

### Projektets syfte

Kingas Kitchen ska bli en personlig digital receptbok där jag kan samla, organisera och dela mina egna recept.

Webbplatsen ska vara visuellt tilltalande, lättnavigerad, responsiv och tillgänglig.

Jag ska som administratör kunna:

- Skapa nya recept.
- Redigera befintliga recept.
- Radera recept med bekräftelsedialog.
- Ladda upp och ändra receptbilder.
- Välja kategori, underkategori och tillfällen.
- Markera vilka recept som ska visas som utvalda.
- Organisera och hantera hela receptsamlingen.

Besökare ska kunna:

- Läsa och utforska recepten.
- Söka efter recept.
- Filtrera och sortera recept.
- Betygsätta recept från 1 till 5 stjärnor.
- Markera och avmarkera favoriter.
- Bocka av ingredienser.
- Navigera mellan kategorier och tillfällen.

**Viktigt:** Endast jag ska kunna skapa, redigera och radera recept. Besökare ska inte ha tillgång till administrationsfunktionerna.

En framtida version ska därför ha säker administratörsinloggning och en databas. Frontendkontroller räcker inte för att skydda administratörsfunktionerna.

---

## 2. Teknik och arkitektur

Projektet ska byggas med:

- React med funktionella komponenter och Hooks.
- TypeScript för typade komponenter, props och datamodeller.
- JavaScript genom React/TypeScript.
- Vite för utvecklingsmiljön.
- React Router för navigation.
- CSS Modules för komponentspecifik styling.
- Global CSS för designsystem, reset och återanvändbara utility-klasser.
- localStorage för lokal lagring i första utvecklingsversionen.
- Semantisk HTML5.
- Git och GitHub för versionshantering.

Använd inte Tailwind CSS, Bootstrap eller andra färdiga CSS-ramverk.

Använd Reacts inbyggda funktioner där det är lämpligt. Undvik onödiga beroenden.

### Föreslagen projektstruktur

```text
kingas-kitchen/
├── public/
│   ├── images/
│   │   ├── recipes/
│   │   └── categories/
│   └── favicon.svg
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── Header/
│   │   ├── Footer/
│   │   ├── Navigation/
│   │   ├── SearchBar/
│   │   ├── RecipeCard/
│   │   ├── CategoryCard/
│   │   ├── CategoryCarousel/
│   │   ├── FeaturedCarousel/
│   │   ├── Rating/
│   │   ├── FavoriteButton/
│   │   ├── IngredientList/
│   │   ├── RecipeForm/
│   │   └── ConfirmDialog/
│   ├── pages/
│   │   ├── Home/
│   │   ├── Recipes/
│   │   ├── RecipeDetails/
│   │   ├── Categories/
│   │   ├── Occasions/
│   │   ├── Favorites/
│   │   ├── Admin/
│   │   └── NotFound/
│   ├── hooks/
│   ├── context/
│   ├── data/
│   ├── types/
│   ├── utils/
│   ├── services/
│   ├── styles/
│   │   ├── reset.css
│   │   ├── variables.css
│   │   ├── globals.css
│   │   └── utilities.css
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

Strukturen är ett förslag och får förbättras om det finns tydliga tekniska skäl.

Skapa endast mappar och filer när de behövs.

---

## 3. Design och visuell identitet

Kingas Kitchen ska ha en modern och hemtrevlig känsla.

Designen ska kännetecknas av:

- Mjuka pastellfärger.
- Ljusa, luftiga ytor.
- Stora och aptitliga matbilder.
- Rundade receptkort.
- Tydliga rubriker.
- Mjuka skuggor.
- Genomtänkta mellanrum.
- Tydliga knappar och länkar.
- Diskreta hover- och fokuseffekter.
- God läsbarhet och färgkontrast.

### Färgpalett

Föreslagna färger:

- Bakgrund / Vanilj: `#F9F5F0`
- Salviagrön: `#DCE8DC`
- Pastellrosa: `#F4DDE4`
- Lavendel: `#DCD5ED`
- Mörk plommon: `#625A80`
- Vit: `#FFFFFF`

Definiera färgerna som CSS-variabler i `:root`.

Använd semantiska variabelnamn, exempelvis:

```css
:root {
  --color-background: #f9f5f0;
  --color-surface: #ffffff;
  --color-primary: #625a80;
  --color-accent-green: #dce8dc;
  --color-accent-pink: #f4dde4;
  --color-accent-lavender: #dcd5ed;
}
```

Komplettera med färger för text, borders, hover, focus och disabled.

Kontrollera kontrasten enligt WCAG.

### Typografi

Använd gärna:

- Ett mjukt, personligt typsnitt för rubriker.
- Ett modernt och lättläst sans-serif-typsnitt för brödtext.

Definiera globala variabler för:

- Font family.
- Font size.
- Font weight.
- Line height.
- Letter spacing.
- Fluid typography med `clamp()`.

Använd `rem` där det är lämpligt.

---

## 4. CSS och responsiv design

All CSS ska byggas mobile first.

Använd:

- CSS Modules för komponenter.
- Globala CSS-variabler.
- CSS reset.
- Logiska CSS-egenskaper som `padding-inline`, `margin-block`, `inset-inline` och `border-block`.
- `rem` i stället för hårdkodade pixlar där det passar.
- `clamp()` för fluid spacing och typografi.
- Flexbox och CSS Grid.
- Responsiva bilder.
- `aspect-ratio`.
- `min()`, `max()` och `clamp()` där det är relevant.

Definiera ett konsekvent spacing-system med variabler.

Skapa utility-klasser för exempelvis:

- `.container`
- `.visually-hidden`
- `.skip-link`

Använd inte onödigt många media queries.

### Ljust och mörkt tema

Förbered designsystemet för både ljust och mörkt tema.

Använd:

```css
:root {
  color-scheme: light dark;
}
```

Definiera också separata semantiska färgvariabler för respektive tema.

Säkerställ att båda teman har tillräcklig kontrast och att formulär, knappar och receptkort fungerar korrekt.

### Animationer

Använd diskreta `transition`-effekter på:

- Knappar.
- Länkar.
- Receptkort.
- Favorithjärtan.
- Karusellkontroller.

Använd `:hover` och `:focus-visible`.

Respektera:

```css
@media (prefers-reduced-motion: reduce) {
  /* Begränsa animationer och rörelse */
}
```

Undvik onödiga eller störande animationer.

---

## 5. Header och navigation

Headern ska innehålla:

- Kingas Kitchen-logotyp.
- Hem.
- Kategorier.
- Tillfällen.
- Alla recept.
- Favoriter.
- Sökfunktion.
- Administrationsfunktion för inloggad administratör.

Navigationen ska vara responsiv.

På mobilen ska en tillgänglig hamburgermeny användas.

Använd tydlig aktiv markering för aktuell sida.

Alla navigationslänkar ska fungera med tangentbord.

Lägg till en skip link som leder direkt till huvudinnehållet.

---

## 6. Startsidan

Startsidan ska innehålla följande sektioner.

### Hero

En välkomnande sektion med:

- Rubriken "Välkommen till Kingas Kitchen".
- En kort personlig beskrivning.
- En stor matbild eller genomtänkt bildkomposition.
- En knapp för att utforska recepten.

### Kategorikarusell

En horisontell karusell med kategorier.

På desktop ska fyra kategorikort visas samtidigt.

Varje kort ska innehålla:

- En stor kategoribild.
- Kategorins namn.
- En klickbar länk till kategorisidan.

Exempel:

- Förrätter.
- Huvudrätter.
- Soppor.
- Efterrätter.
- Grillat.
- Grytor.
- Buffé.
- Bakning.

Karusellen ska:

- Ha vänster- och högerpilar.
- Kunna bläddras manuellt.
- Ha en lugn automatisk växling.
- Pausas vid hover och tangentbordsfokus.
- Respektera reduced motion.
- Vara tillgänglig med tangentbord.
- Visa färre kort på mindre skärmar.

### Utvalda recept

Under kategorierna ska sektionen "Utvalda recept" visas.

På desktop visas två större receptkort samtidigt.

Varje kort innehåller:

- Receptbild.
- Recepttitel.
- Kategori.
- Kort beskrivning.
- Favoritknapp.
- Eventuellt betyg.

Denna karusell ska endast bläddras manuellt med pilar.

På mobilen visas ett receptkort åt gången.

### Fler sektioner

Förslag:

- Senast tillagda recept.
- Populära recept.
- Inspiration efter tillfälle.

Prioritera en luftig startsida utan för många sektioner.

---

## 7. Receptkategorier

Recepten ska organiseras i huvudkategorier och underkategorier.

### Förrätter
- Kalla
- Varma

### Huvudrätter
- Kyckling
- Fisk
- Nötkött
- Fläskkött
- Vegetariskt
- Pasta

### Efterrätter
- Tårtor
- Kakor
- Pajer
- Småkakor
- Glass och parfait

### Grytor
- Kött
- Fisk
- Kyckling
- Vegetariskt

### Soppor
- Vegetariska
- Kyckling
- Fisk
- Kött

### Grillat
- Kyckling
- Nötkött
- Fläskkött
- Fisk
- Grönsaker

### Buffé
- Kyckling
- Ost
- Korv
- Frukt
- Smårätter

### Bakning
- Bröd
- Bullar
- Muffins
- Småkakor

Kategorier och underkategorier ska definieras centralt och inte hårdkodas på flera olika ställen.

---

## 8. Tillfällen

Skapa en separat sida för recept efter tillfälle.

Exempel:

- Frukost.
- Brunch.
- Buffé.
- Födelsedag.
- Jul.
- Påsk.
- Midsommar.
- Nyår.
- Sommarfest.
- Vardagsmiddag.
- Helgmiddag.

Ett recept ska kunna tillhöra en kategori och flera tillfällen samtidigt.

### Etapp 3B – status och återstående arbete

Verifieringsstatus den 26 december 2026. Arbetet med 15 huvudkategorier, 92 underkategorier och 13 tillfällen är godkänt. Äldre klassificeringar och sparvärdet Sommarfest bevaras. Paket 7 är committat och pushat, paket 8:s schemaverifiering är avslutad och paket 9:s taggregister, datastöd och additiva produktionsmigration är slutgodkända, committade och pushade. Samtliga skrivskyddade efterkontroller av migrationen är godkända. Se [verifieringsrapporten i README](README.md#recepttaggar--verifierad-produktionsmigration-paket-9).

Taggväljaren i Admin är slutgodkänd, committad och pushad. Samtliga 162 applikationstester, manuella responsivitets- och tillgänglighetskontroller, tre kontroller av osparade ändringar och sex funktionella produktionskontroller har passerat. Det syntetiska testreceptet är borttaget och slutlig SQL88 bekräftar 15 bevarade recept, 6 privata källor, 0 föräldralösa källor, 15 tomma tagglistor och oförändrade datafingeravtryck. Se [taggväljarens verifieringsresultat](README.md#taggväljare-i-admin--verifierade-sparflöden).

Automatiska taggförslag vid receptimport är implementerade, slutgodkända, committade och pushade. Samtliga 168 applikationstester och 6/6 manuella importkontroller har passerat, liksom responsivitets- och tillgänglighetskontrollerna. Förslagen är separata från sparade taggar och kräver administratörens uttryckliga val. Se [importförslagens verifieringsresultat](README.md#automatiska-taggförslag--verifierad-import).

Publik taggvisning och taggfiltrering är implementerade, slutgodkända, committade och pushade. Samtliga 172 applikationstester, manuella katalog-, responsivitets- och tillgänglighetskontroller samt 4/4 positiva manuella taggkontroller med syntetiska recept har passerat. Ingen produktionsskrivning genomfördes och den isolerade testmiljön är avvecklad. Lokal main, origin/main och GitHubs main verifierades på e7f501a. Se [verifieringsresultaten för publik taggvisning](README.md#publik-taggvisning-och-taggfiltrering--verifierad).

Publik paginering och valbart antal recept per sida är implementerade, slutgodkända, committade och pushade. Samtliga 179 applikationstester och 6/6 manuella testmoment med 200 syntetiska recept har passerat. Responsivitet, tangentbordsstöd, synligt fokus, enhetlig sidstorleksväljare, förbättrade avstånd samt knappen Stäng taggar är manuellt godkända. Den isolerade testmiljön är avvecklad. Lokal main, origin/main och GitHubs main verifierades på 786b835. Se [verifieringsresultaten för publik paginering](README.md#publik-paginering--verifierad-receptkatalog).

Förbättrad recepthantering i Admin är implementerad, slutgodkänd, committad och pushad. Samtliga 187 applikationstester, inklusive 8/8 nya Admin-tester, och 6/6 manuella testmoment med 200 syntetiska recept har passerat. Sparad och avbruten redigering, dynamisk totalräknare, sidkorrigering efter radering, responsivitet, tillgänglighet och samtliga UI- och UX-förbättringar är godkända. Den isolerade testmiljön är avvecklad utan produktionsskrivningar. Lokal main, origin/main och GitHubs main verifierades på b6a6c4b. Se [verifieringsresultaten för Admin](README.md#förbättrad-recepthantering-i-admin--verifierad).

Det separata mindre UX-paketet på receptdetaljsidan är implementerat, slutgodkänt, committat och pushat. Hela tillagningssteget är klickbart med en semantisk label per checkbox. Återställ portioner är högerjusterad och iPad-layouten samlar portionskontrollerna till höger om rubriken. Avmarkera alla bockade ingredienser och steg har samma lila accent- och hoverfärger som Återställ portioner. Befintlig portionsberäkning, checklistor, stegräknare, tillgänglighet och utskriftslayout bevaras. Samtliga 188 applikationstester, inklusive 36/36 receptvytester, och manuella funktionella och visuella kontroller är godkända. Lokal main, origin/main och GitHubs main verifierades på 68a8cbf. Se [verifieringsresultaten för receptdetaljens UX](README.md#ux-förbättringar-på-receptdetaljsidan--verifierade).

Samlad slutverifiering av Etapp 3B genomfördes den 26 december 2026 med återanvändning av tidigare godkända isolerade tester, produktionskontroller, manuella funktionella kontroller samt responsivitets- och tillgänglighetskontroller. Samtliga paket är verifierade på oförändrad applikationskod med 188/188 applikationstester, godkända TypeScript- och buildkontroller samt 0 lintfel och 7 befintliga varningar. Git-referenserna och avvecklingen av tillfälliga testresurser har kontrollerats. Inga blockerande avvikelser kvarstår inom Etapp 3B:s godkända omfattning. Tolknings- och verifieringsbegränsningar, återstående säkerhetsarbete före publicering och sammanställning av godkända resultat finns i [slutrapporten för Etapp 3B](README.md#etapp-3b--samlad-slutverifiering). Projektet är redo för separat godkännande av Etapp 3D. Gemensam dokumentationscheckpoint för Etapp 3B och den fortsatta projektplanen inväntar godkännande.

Överenskommen fortsatt arbetsordning:

1. Slutför Etapp 3B genom godkännande av slutrapport och gemensam dokumentationscheckpoint.
2. Etapp 3D – Egna receptbilder och Supabase Storage.
3. Etapp 3C – Timer och förbättrad matlagningsupplevelse.
4. Etapp 4 – Enligt befintlig projektplan.
5. Etapp 4B – Smart inköpslista.
6. Etapp 5 – Tester, dokumentation, automatiska backuper samt integritet, GDPR, cookies och användarvillkor.
7. Etapp 6 – Flerspråkighet på svenska, polska och engelska.

Tagg-ID:n ska förbli stabila och åtskilda från visningsetiketter. Varje kommande etapp planeras och godkänns separat.

#### Genomfört och verifierat paket – paginering i receptkatalogen

- Valbart antal recept per sida i en kompakt, rundad dropdown med nedåtpil och etiketten Recept per sida. Det valda antalet ska alltid synas direkt. Alternativen är 15 (standard), 30, 60 och Alla.
- Återanvändbar pagineringskomponent med synkroniserad, centrerad sidnavigering direkt ovanför och under receptkorten. Dölj pagineringen när den inte behövs.
- Sökning, filtrering och sortering omfattar hela receptsamlingen före paginering. Dynamisk resultaträknare, exempelvis Visar 1–15 av 200 recept.
- Återgå till första sidan vid ändrad sökning, filtrering, sortering eller sidstorlek.
- Återställning av filter bevarar sidstorleken. Ogiltiga sidnummer korrigeras efter slutförd receptinläsning och tomma urval visar 0 recept.
- Synkronisera sidnummer och sidstorlek med URL-parametrar för omladdning, delade länkar och bakåt-/framåtnavigering.
- Responsiv, tillgänglig sidnavigering med tangentbordsstöd och synliga fokusmarkeringar. Återanvänd befintlig lazy loading av receptbilder där det är lämpligt.
- Bevara den befintliga designen och responsiva layouten på Alla recept. På laptop ligger Kategori, Tillfälle, Svårighetsgrad och Sortera efter fortsatt på samma rad i fyra kolumner.
- Placera ett kompakt selectfält för Recept per sida bredvid resultaträknaren på laptop, med Dela recepturval kvar till höger. På mindre skärmar får elementen placeras under varandra vid behov.
- Bevara befintliga färger, typografi, rundade hörn, spacing och designvariabler. Undvik onödiga ändringar i layouten.
- Utgångspunkten är klientbaserad paginering med befintliga receptdata, utan nya API-anrop eller databasmigrationer. Serverbaserad paginering kan utvärderas senare vid behov.
- Utforma gemensamma komponenter och funktioner så att pagineringen och sidstorleksväljaren senare kan återanvändas i Admin.
- Enhetlig kompakt dropdown med semibold etikett på alla skärmstorlekar. Knappen Stäng taggar återför fokus till taggsektionens rubrik med bevarade filter, sidinställningar och URL.

#### Genomfört och verifierat paket – Förbättrad recepthantering i Admin

- Bevara den befintliga globala sökfunktionen och tillhandahåll sökning i Admin med återanvändning av befintlig söklogik. Inför kategorifilter med samtliga befintliga huvudkategorier.
- Sortera efter Alfabetisk ordning (A–Ö), Alfabetisk ordning (Ö–A), Nyast först (standard) och Äldst först. Använd deterministisk svensk alfabetisk sortering och receptens skapandedatum för datumordning.
- Synkroniserad paginering ovanför och nedanför recepttabellen. Återanvänd samma kompakta sidstorleksväljare med alternativen 15 (standard), 30, 60 och Alla.
- Dynamisk räknare för totalt antal sparade recept, separat från antalet filtrerade recept. Använd befintlig receptlista utan extra API-anrop.
- Återställning av filter rensar sökning och kategori, återställer Nyast först och återgår till sida 1 med bevarad sidstorlek. Bevara sökning, kategori, sortering, sidstorlek och aktuell sida när administratören återvänder från sparad eller avbruten redigering.
- Hantera aktuell sida korrekt när ett recept tas bort eller inte längre matchar filtreringen.
- Bevara befintlig recepttabell och dess responsiva horisontella scroll.
- Godkänd responsiv filterpanel med bredare sökfält på laptop, versala filteretiketter, enhetlig kompakt dropdown och lila understruken återställningsknapp. Resultaträknare och sidstorlek placeras till vänster med återställning till höger, och på mobil ligger resultaträknaren på egen rad.
- Centrerade tomma filterresultat med luft, rundad streckad ram och naturlig radbrytning. Tillbaka till receptlistan har lila accentfärg utan synlig kant eller bakgrund, med bevarad vänsterpil, placering, klickyta, hover och fokus.

#### Gemensamma tekniska krav för båda paketen

- Återanvänd befintlig kategoridata, sök- och sorteringslogik där det är lämpligt.
- Återanvänd pagineringskomponenten, sidstorleksväljaren och gemensamma beräkningsfunktioner. Undvik duplicerad kod och onödig abstraktion.
- Använd befintliga designvariabler, färger, typsnitt och komponentmönster. Arbeta mobile-first med logiska CSS-egenskaper, semantisk HTML, tangentbordsstöd och synligt fokus.
- Använd korta, relevanta svenska kodkommentarer.
- Inga nya beroenden eller databasändringar utan motiverat behov och separat godkännande.

Den fortsatta utvecklingen följer den överenskomna arbetsordningen ovan. Befintliga säkerhets-, responsivitets- och tillgänglighetskrav gäller även kommande etapper.

---

## 9. Receptdetaljer

Varje recept ska ha en egen sida med en unik URL.

Exempel:

`/recept/kramig-kycklingpasta`

Sidan ska innehålla:

- Stor receptbild.
- Recepttitel.
- Kort beskrivning.
- Kategori och underkategori.
- Tillfällen.
- Tillagningstid.
- Antal portioner.
- Svårighetsgrad.
- Ingredienser.
- Instruktioner.
- Betygsättning.
- Favoritmarkering.
- Utskriftsknapp.

### Layout

På desktop ska ingredienser och tillagningsinstruktioner visas bredvid varandra.

På mobilen ska de placeras under varandra.

### Ingredienser

Ingredienserna ska visas som en checklista.

Användaren ska kunna bocka av varje ingrediens.

Använd tillgängliga checkbox-komponenter med korrekta labels.

### Gör så här

Instruktionerna ska visas som en numrerad lista med tydliga steg.

### Portioner

Lägg gärna till möjlighet att ändra antal portioner.

Ingrediensmängder ska då räknas om när det är tekniskt möjligt.

### Etapp 3C – Timer och förbättrad matlagningsupplevelse

Planerade funktioner:

- Timer under ingredienserna.
- Möjlighet att starta en timer direkt från tidsangivelser i tillagningsinstruktionerna, inklusive automatisk tolkning av svenska tidsangivelser.
- Flera samtidiga timers.
- Starta, pausa, återuppta och återställa varje timer.
- Ljudsignal när en timer är klar.
- Korrekt nedräkning även vid flikbyte.
- Responsiv, kompakt och tillgänglig design enligt befintliga designprinciper.
- Timerkontroller döljs i utskriftsversionen.

Återanvänd befintliga komponenter, funktioner och designvariabler där det är lämpligt. Etapp 3C planeras när Etapp 3D är avslutad.

---

## 10. Receptadministration

Endast administratören ska kunna:

- Skapa recept.
- Redigera recept.
- Radera recept.
- Hantera bilder.
- Välja utvalda recept.

### Formulär för nytt recept

Formuläret ska innehålla:

- Titel.
- Kort beskrivning.
- Bild.
- Bildens alt-text.
- Huvudkategori.
- Underkategori.
- Tillfällen.
- Tillagningstid.
- Portioner.
- Svårighetsgrad.
- Ingredienser.
- Instruktioner.
- Markering för utvalt recept.

Ingredienser och instruktioner ska kunna läggas till och tas bort dynamiskt.

Använd tillgängliga formulär med labels, validering och tydliga felmeddelanden.

Vid radering ska en bekräftelsedialog visas.

### Lagring och säkerhet

Första versionen ska kunna utvecklas lokalt med exempeldata och localStorage.

Detta är endast en prototyp, inte ett säkert administratörssystem.

För en publicerad webbplats ska vi senare använda:

- Säker autentisering.
- Databas.
- Serverbaserad behörighetskontroll.
- Säker bildlagring.

Administratörsrättigheter får inte enbart kontrolleras i React eller localStorage.

---

## 11. Sökfunktion

Implementera en sökfunktion med förslag i realtid.

När användaren skriver ska matchande recept visas direkt.

Sökningen ska kunna matcha:

- Recepttitel.
- Kategori.
- Underkategori.
- Eventuellt ingredienser.

Användaren ska kunna klicka på ett förslag och navigera direkt till receptet.

Sökfunktionen ska:

- Vara tillgänglig med tangentbord.
- Ha tydlig fokusmarkering.
- Kunna stängas med Escape.
- Visa ett meddelande om inga recept matchar.
- Ha lämplig ARIA-semantik för sökförslag.

---

## 12. Alfabetisk sortering

Recepten ska sorteras i bokstavsordning direkt när de laddas.

Sorteringen ska stödja det svenska alfabetet:

A–Z, Å, Ä, Ö.

Använd exempelvis:

```ts
recipes.sort((a, b) =>
  a.title.localeCompare(b.title, "sv")
);
```

Undvik att mutera React state direkt. Skapa en kopia av arrayen före sortering.

---

## 13. Betygsättning

Varje recept ska kunna betygsättas med 1–5 stjärnor.

Krav:

- Klickbara stjärnor.
- Tydlig hover-effekt.
- Tillgänglig tangentbordsnavigation.
- ARIA-labels eller motsvarande tillgängliga namn.
- Visuell markering av valt betyg.
- Betyget ska sparas i localStorage.
- Betyget ska återställas när sidan laddas om.
- Varje betyg ska kopplas till rätt recept-ID.

I första versionen är betyget personligt och lokalt i webbläsaren.

Gemensamma betyg mellan besökare kräver en framtida databaslösning.

---

## 14. Favoriter

Varje receptkort ska ha ett hjärta.

Användaren ska kunna:

- Klicka på hjärtat för att spara receptet.
- Klicka igen för att ta bort favoriten.
- Se vilka recept som är favoriter.
- Besöka en separat favoritsida.

Favoriterna ska sparas i localStorage med recept-ID.

Favoritstatus ska finnas kvar efter omladdning.

Favoritknappen ska ha ett tillgängligt namn och korrekt `aria-pressed`.

---

## 15. Footer

Footern ska innehålla:

- Kingas Kitchen.
- Kort beskrivning.
- Hem.
- Kategorier.
- Tillfällen.
- Alla recept.
- Favoriter.
- Eventuellt kontaktlänk.

Alla länkar ska vara klickbara och leda till rätt sida.

Visa dynamiskt copyright-år i React:

```tsx
&copy; {new Date().getFullYear()} Kingas Kitchen
```

Använd semantisk `<footer>`.

---

## 16. Tillgänglighet

Tillgänglighet ska vara en del av utvecklingen från början.

Använd:

- Semantisk HTML.
- Korrekt rubrikhierarki.
- Skip link.
- Synlig `:focus-visible`.
- Tangentbordsnavigation.
- Labels på formulärfält.
- Alt-texter på meningsbärande bilder.
- `alt=""` på dekorativa bilder.
- ARIA-attribut där de faktiskt behövs.
- Tillräcklig färgkontrast.
- Tydliga felmeddelanden.
- Responsiv layout.
- Reduced motion.
- Korrekt disabled-tillstånd.
- Tillgängliga dialoger och karuseller.

Sikta på WCAG 2.2 AA.

Undvik onödiga ARIA-attribut när semantisk HTML redan ger rätt funktion.

---

## 17. SEO och prestanda

Implementera grundläggande SEO.

I `index.html` ska följande finnas:

- `lang="sv"`
- En relevant title.
- Meta description.
- Meta author.
- Meta keywords om det önskas, även om det inte påverkar Googles ranking.
- Viewport-inställning.
- Favicon.

Exempel på beskrivning:

"Upptäck Kingas Kitchen – en personlig receptsamling med inspiration till förrätter, huvudrätter, efterrätter, bakning och festliga tillfällen."

Ange:

```html
<meta name="author" content="Kinga Szayer" />
```

Förbered stöd för individuella sidtitlar och metabeskrivningar.

Tänk på att en vanlig Vite-baserad SPA kan behöva prerendering eller SSR för mer avancerad SEO vid publicering.

### Prestanda

Använd:

- Lazy loading för bilder som inte behöver laddas direkt.
- Optimerade bilder i WebP eller AVIF.
- Rätt bildstorlekar.
- Responsiva bilder.
- Koddelning där det passar.
- Stabil layout för att undvika CLS.
- Effektiv state-hantering.
- Minimalt antal beroenden.

Målet är goda Lighthouse-resultat för Performance, Accessibility, Best Practices och SEO.

---

## 18. README.md

Skapa en tydlig README på svenska.

Den ska innehålla:

- Projektets namn.
- Kort beskrivning.
- Syfte.
- Teknikstack.
- Funktioner.
- Projektstruktur.
- Installationsinstruktioner.
- Hur projektet startas.
- Information om localStorage.
- Tillgänglighet.
- Framtida förbättringar.
- Författare: Kinga Szayer.

README ska uppdateras när större funktioner blir färdiga.

---

## 19. Framtida förbättringar

Följande funktioner kan utvecklas senare:

- Säker administratörsinloggning.
- Supabase eller annan databas.
- Säker uppladdning och lagring av bilder.
- Smart inköpslista enligt kraven för Etapp 4B nedan.
- Utskriftsvänliga recept.
- Portionsomräkning.
- Personliga anteckningar.
- Avancerad filtrering.
- Flerspråkighet: svenska, polska och engelska.
- Import och export av recept.
- Möjlighet att dela recept via länk.

### Etapp 4B – Smart inköpslista

Planerade funktioner:

- Egen inköpslistasida med ikon i sidhuvudet och antal återstående varor vid ikonen.
- Lägg till ingredienser från ett eller flera recept med automatisk anpassning efter valt portionsantal.
- Sammanräkning av ingredienser när namn och måttenheter är kompatibla.
- Lägg till egna varor samt redigera och ta bort enskilda varor.
- Sortering efter butiksavdelning som standard, utan synliga avdelningsrubriker. Alternativ sortering A–Ö, Ö–A och efter tilläggsordning.
- Hela varans rad ska vara klickbar. Avbockade varor visas med grön bakgrund, bock och genomstruken text.
- Dölj avbockade varor, avmarkera alla och rensa avbockade varor.
- Rensa hela listan med bekräftelsedialog.
- Automatisk lagring av inköpslista och valda inställningar.
- Kopiera inköpslistan.
- Skriv ut inköpslistan med kompakt A4-layout och kryssrutor.
- Dela inköpslistan via enhetens delningsfunktion med kopiering som reservlösning.
- Kopiering, utskrift och delning ska respektera vald sortering och inställningen Dölj avbockade varor.
- Responsiv, kompakt och tillgänglig design enligt befintliga designprinciper.

Utgångspunkten är lokal lagring utan krav på användarkonto. Återanvänd befintliga komponenter, funktioner och designvariabler där det är lämpligt, exempelvis portionsomräkning, checklistor och delningsfunktion. Synkronisering mellan enheter och gemensamma inköpslistor kan utvärderas som framtida utökningar. Detaljplanering sker inför Etapp 4B.

### Erfarenheter inför Etapp 5 – automatiserad säkerhetskopiering och verifiering

Följande tekniska erfarenheter ska tas med när backup- och verifieringsrutiner automatiseras:

- Avaktivera Bracketed Paste Mode tillfälligt vid dold interaktiv lösenfrasinmatning och återställ terminalinställningarna även vid avbrott.
- Verifiera tomma Docker-arrayer direkt i JSON-representationen. I Windows PowerShell 5.1 kan `ConvertFrom-Json` återge `[]` som `$null`, medan `@($null).Count` kan ge 1.
- Kontrollera faktisk GnuPG-agent- och socketidentitet före agentavslutning. En agent kan redan ha avslutats när den interaktiva sessionen stängs. Separata Assuan-anslutningar har en kvarstående begränsning mellan identitetskontroll och avslutning.
- Använd `attnum` som `smallint` vid `has_column_privilege` och anropa `aclexplode(a.attacl)` direkt för nullable kolumn-ACL. En tom nolldimensionell ACL-array kan orsaka SQLSTATE `22023`.
- Beakta portabel AWK-syntax och PowerShells automatiska variabler, använd `git --no-optional-locks status` vid skrivskyddad Git-kontroll och bevara verifierade filidentiteter i backupinventeringen.

Godkänd målbild för den framtida automatiseringen:

- Schemalagd backup av alla aktuella och ändrade recept, med daglig nattlig körning som föreslagen utgångspunkt. Efter Etapp 3D tillkommer separat backup av egna receptbilder och tillhörande Storage-metadata.
- Kryptering före lagring, säker lagringsplats oberoende av produktionsdatabasen och Git-repot, versionshistorik och dokumenterad lagringspolicy.
- Automatiserad SHA-256-verifiering, regelbundna isolerade provåterställningar samt kontroll av CA-certifikatets giltighet och dokumenterad förnyelserutin. Nuvarande certifikat utgår den 26 april 2031.
- Automatisk avisering vid misslyckanden. Admin ska kunna visa senaste lyckade backup, nästa planerade backup och senaste verifieringsresultat samt initiera en extra backup med säker behörighetskontroll.
- Körning även när användarens dator är avstängd, oberoende av Netlifys deployprocess. Avgränsade behörigheter, skyddade hemligheter och fortsatt användarkontroll över känsliga uppgifter och viktiga godkännanden.
- Dokumenterade och så långt som möjligt automatiserade återställningsrutiner. Begränsningar kring swap, fysisk radering, lokal Auth-simulering och fullständig återställning av Supabases hanterade tjänster ska dokumenteras.

GitHub Actions kan utvärderas som första kandidat. Slutligt teknikval, lagringslösning, kostnader, säkerhetsarkitektur och schemaläggning beslutas inför implementationen i Etapp 5.

### Etapp 5 – Integritet, GDPR, cookies och användarvillkor

Grundprincipen är att undvika onödig spårning, insamling av personuppgifter och krav på användarkonto för besökare. Före offentlig publicering ska den då aktuella implementationen granskas enligt följande planerade krav.

- Granska kodbasens användning av cookies, `localStorage`, `sessionStorage` och eventuell annan webbläsarlagring.
- Kartlägga personuppgiftsbehandling, nätverksanrop och externa tjänster, inklusive Supabase och Netlify.
- Kontrollera vilka uppgifter som lagras, varför de lagras och hur länge de bevaras.
- Utreda behovet av cookiesamtycke och eventuell cookie-banner enligt de då aktuella svenska och europeiska reglerna.
- Undersöka möjligheten för besökare att radera lokalt sparade uppgifter.
- Ta fram förslag på integritetspolicy, information om cookies och lokal lagring samt användarvillkor.
- Beakta upphovsrätt, receptkällor, bilder och allergiinformation.
- Planera tillgängliga och diskreta policylänkar i footern enligt befintliga designprinciper.

När delmomentet påbörjas ska den aktuella kodbasen, datalagringen och de faktiskt använda tjänsterna granskas. Konkreta åtgärds- och dokumentationsförslag utvärderas och godkänns gemensamt före implementation och offentlig publicering. De befintliga backupmålen och prioriteringarna i Etapp 5 bevaras.

---

## 20. Så vill jag att du arbetar som AI-assistent

Jag använder Google Antigravity i VS Code för att både utveckla projektet och lära mig hur AI-assisterad programmering fungerar.

Jag vill därför att du fungerar som en pedagogisk frontendmentor.

Följ dessa regler:

1. Kommunicera med mig på svenska.
2. Arbeta steg för steg.
3. Gör bara ett tydligt steg åt gången.
4. Förklara vad vi ska göra och varför.
5. Visa vilka filer som behöver skapas eller ändras.
6. Förklara viktiga delar av React-, TypeScript- och CSS-koden.
7. Använd korta, relevanta kommentarer på svenska i koden.
8. Följ mobile-first-principen.
9. Använd logiska CSS-egenskaper.
10. Prioritera semantisk HTML och tillgänglighet.
11. Undvik onödiga beroenden.
12. Föreslå förbättringar, men förklara dem innan de implementeras.
13. Ändra inte befintliga filer utan att först förklara ändringarna.
14. Be om mitt godkännande innan du gör större förändringar.
15. Kör inte destruktiva terminalkommandon utan mitt godkännande.
16. Hjälp mig förstå och åtgärda eventuella fel.
17. Kontrollera att projektet fungerar efter varje större steg.
18. Håll komponenterna återanvändbara och koden lättläst.
19. Föreslå Git-commits när en funktion är färdig.
20. Skapa inte hela projektet automatiskt.

### Viktigt – börja med planering

Min projektmapp `kingas-kitchen` är för närvarande helt tom.

Börja därför med att:

1. Analysera projektbeskrivningen.
2. Föreslå en rimlig utvecklingsordning.
3. Bekräfta teknikstacken.
4. Föreslå vilka filer och mappar som behövs i första steget.
5. Förklara hur vi skapar React + TypeScript med Vite i den befintliga projektmappen.

**Vänta på mitt godkännande innan du skapar filer, installerar paket eller kör terminalkommandon.**
