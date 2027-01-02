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

### Gemensam dialogdesign

- Alla egna dialogrutor använder ett kompakt formspråk med cirka 16 px vertikal och 24 px horisontell padding, cirka 8 px mellan innehållselementen och ovala åtgärdsknappar med cirka 4 px vertikal padding. Utgå från befintliga färg-, typografi-, spacing- och radievariabler.
- Återanvänd ConfirmDialog för bekräftelser, inklusive radering av recept, bilder, timers och favoriter samt osparade ändringar. Delningsdialogerna behåller sitt innehåll och sin funktion och återanvänder de gemensamma måtten. Behåll färgskillnaden mellan normala och destruktiva åtgärder.
- Dialogerna ska följa mobile-first, logiska CSS-egenskaper, tillräckliga tryckytor på pekskärmar, tydligt fokus, korrekt tangentbordsnavigation och fokusåterställning. Befintliga bekräftelse- och säkerhetsregler bevaras även i kommande dialoger.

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
4. Etapp 3C.1 – Tips och praktiska matlagningsråd.
5. Etapp 3C.2 – Kompakta avslutade tillagningssteg.
6. Etapp 3C.3 – Ingredienser per tillagningssteg.
7. Etapp 4 – Enligt befintlig projektplan.
8. Etapp 4B – Smart inköpslista.
9. Etapp 5 – Tester, dokumentation, automatiska backuper samt integritet, GDPR, cookies och användarvillkor.
10. Etapp 6 – Flerspråkighet på svenska, polska och engelska.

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

### Etapp 3D – Egna receptbilder och Supabase Storage

Implementationsplanen är genomförd i sex paket med separat godkännande av produktionsändringar. Samlad slutverifiering 3D.5 genomförd den 31 december 2026; slutgodkännande och dokumentationscheckpoint återstår.

#### Bildval och lokal bearbetning

- Administratören ska kunna välja egna fotografier och AI-genererade bilder från dator och mobil, förhandsgranska dem och byta eller ta bort en egen receptbild.
- JPEG, PNG och WebP accepteras som ingående format. Ursprunglig filstorlek får vara högst 20 MB (20 000 000 byte). Kontrollera komprimerade bildhuvuden och begränsa originalet till 50 megapixlar före fullständig bildavkodning, med ett tydligt svenskt felmeddelande vid överskridande.
- Optimera bilden lokalt till WebP med cirka 82 % kvalitet som utgångspunkt. Längsta sidan får vara högst 1 600 px utan uppskalning. Bevara proportionerna, korrekt bildrotation och hela motivet utan automatisk beskärning. Ta bort känslig metadata vid bearbetningen.
- Eftersträva 150–400 kB och kräv högst 1 MB (1 000 000 byte) för den optimerade filen. Mindre bilder ska inte göras större för att nå målet. Bevara transparens i PNG och WebP. Visa ursprunglig och optimerad filstorlek samt dimensioner i Admin. Ge tydliga svenska felmeddelanden vid inkompatibla format, för stora filer och misslyckad bildbearbetning.
- Återanvänd befintligt receptformulär, bildvisning, alt-text, formulärvalidering och hantering av osparade ändringar. Förhandsgranskningen ska vara lokal och bildfilen laddas upp först när administratören uttryckligen sparar receptet.
- Bevara befintliga lokala bilder och importerade bildreferenser. Använd befintliga `image_url` och `image_alt` för nya egna bilder. Vid borttagning utan ersättningsbild används en neutral lokal reservbild.
- Bevara befintlig grön och lila färgstil, designvariabler och tillgänglighetsprinciper med mobile-first, logiska CSS-egenskaper, semantiska kontroller, tydligt fokus och responsiv bildvisning.

#### Storage, behörigheter och livscykel

- Använd den publika bucketen `recipe-images` med unika UUID-baserade objektnamn, föreslagen struktur `recipes/<uuid>.webp` och utan överskrivning. Publik läsning via bildens URL möjliggör även åtkomst mellan uppladdning och bekräftad receptsparning. Denna begränsning är accepterad.
- Begränsa skrivoperationer till behörig administratör med serverbaserad identitetskontroll. Begränsa bucketens filstorlek och MIME-typ till högst 1 MB och `image/webp`. Server- och Storage-begränsningar ska verifieras oberoende av frontendvalideringen, inklusive vilken faktisk innehållsvalidering Storage genomför.
- Bevara befintliga RPC-funktioner och receptens säkerhetsregler. Hantera avbrutna utkast lokalt och fel i uppladdning eller receptsparning utan automatiska osäkra omkörningar.
- Vid bildbyte eller borttagning ska receptets sparresultat och bildens referensstatus vara säkert verifierade före fysisk radering. Beakta samtidiga sparningar, flera Admin-flikar och delade bildreferenser. Radera aldrig vid osäkert sparresultat eller osäker referensstatus.
- Fysisk bildradering omfattas av den verifierade serverbaserade samordningen från 3D.4, med beständiga reservationer, spärr mot nya referenser under rensningen, 24 timmars skyddstid och förnyad identitets- och referenskontroll. Osäkra resultat och aktiv reservation förblir spärrade även efter skyddstiden.
- Förbered Etapp 5 för separat krypterad säkerhetskopiering av Storage-bilder och tillhörande metadata, med manifest över objektens sökvägar, storlekar, MIME-typer och SHA-256 samt kontroll av kopplingen till recept vid provåterställning. Befintliga backupmål gäller även bilderna.

#### Utvecklingspaket

1. **3D.1 – Storage och säkerhet:** Förbered bucketkonfiguration och avgränsade behörigheter. Verifiera med isolerad Storage- och Auth-miljö, syntetiska identiteter och bilder före separat godkännande av produktionskonfigurationen.
2. **3D.2 – Bildval och lokal optimering:** Filval, format- och storleksvalidering, rotation, WebP-konvertering, förhandsgranskning och alt-text i Admin.
3. **3D.3 – Uppladdning och receptsparning:** Integrera uppladdning med befintliga sparflöden, hantera fel och osäkra svar samt bevara lokala och importerade bilder.
4. **3D.4 – Bildbyte, borttagning och överblivna bilder:** Verifiera referenser och samtidighet, hantera överblivna objekt och införa säker fysisk radering först efter godkänd lösning.
5. **3D.4B – Utökade sätt att lägga till receptbilder:** Inklistring från urklipp, knapp för inklistring där webbläsarstöd finns samt dra och släpp, med återanvändning av befintligt bildutkast och säker uppladdning.
6. **3D.5 – Samlad verifiering:** Automatiserade tester, isolerade funktionella tester och responsiv manuell kontroll på mobil, iPad och laptop samt dokumentation och förberedelse inför bildbackuper i Etapp 5.

#### 3D.4B – Utökade sätt att lägga till receptbilder (genomfört)

- Stöd inklistring av kopierade bilder med Ctrl + V på datorn samt inklistring på mobil och surfplatta. Visa en tydlig knapp ”Klistra in bild” där webbläsaren erbjuder stöd. Stöd även dra och släpp på datorn.
- Bevara den befintliga filväljaren och fältet Bild-URL. Skilj mellan kopierade bilddata och kopierade bildadresser. Befintliga textfält ska fortsatt stödja vanlig inklistring av text, utan att bildhanteringen tar över textens inklistring.
- Låt bilddata från urklipp och dra och släpp gå genom befintlig bildvalidering, lokal WebP-optimering, förhandsgranskning och hantering av bildutkast, med samma formatkrav, storleks- och dimensionsgränser samt säkerhetsregler som bildval från fil. Återanvänd befintlig arkitektur för att byta eller ångra bildval.
- Ladda upp bilden först när hela receptet sparas genom befintlig sparknapp och servervaliderad uppladdning. Inklistrade bilddata ska lagras i den egna Supabase Storage-bucketen `recipe-images` med en unik bild-URL. Kopierade bildadresser hanteras genom befintligt Bild-URL-flöde.
- Ge tydlig svensk återkoppling vid ogiltiga bilder, nekad urklippsbehörighet, misslyckad bearbetning eller begränsat webbläsarstöd. Följ projektets tillgänglighets- och responsivitetsprinciper, med tydliga kontroller och tangentbordsstöd.
- Inför implementationen ska aktuellt webbläsarstöd, behörighetskrav och begränsningar undersökas, framför allt för iOS/Safari och Android/Chrome. Verifiera vilka bildformat och typer av urklippsdata respektive plattform faktiskt tillhandahåller och skilj mellan händelsebaserad inklistring och uttrycklig läsning från urklipp. Behåll filväljaren som fungerande reservväg när stöd saknas.
- Implementation och verifiering genomfördes separat efter avslutad 3D.4. Hela bildområdet, inklusive befintlig och optimerad förhandsgranskning, tar emot släppta bilder och får diskret dragmarkering. Webbläsarens standardbeteende för släppta bilder förhindras inom området. Hjälptexten beskriver dra och släpp, inklistring och filväljaren. Den lokala reservbilden visas vid laddningsfel utan att ändra ursprunglig Bild-URL eller alt-text. Försenad urklippsläsning får inte skriva över ett nyare bildval.
- Manuell verifiering godkänd den 31 december 2026. Samtliga bildval, ångra, bildoptimering, filinformation, förhandsgranskning, reservbild, textinklistrning, Bild-URL, responsivitet på iPhone SE, iPad Mini och laptop samt tangentbordsnavigation och fokus är godkända. Inaktiverad underkategori hoppas över korrekt. Första testerna utfördes i ordinarie lokal utvecklingsmiljö (5173) utan sparning, kompletterande tester i isolerad miljö (5174).
- Automatiserade kontroller godkända: 5/5 nya tester, 44/44 regressionstester och 6/6 isolerade webbläsarkontroller i ursprunglig implementation; 39/39 riktade tester och 5/5 webbläsarkontroller efter utökat släppområde; 6/6 riktade tester och godkända isolerade webbläsarkontroller efter reservbildsjustering. Omgångarna överlappar. TypeScript, lint och whitespace efter justeringarna godkända, med åtta befintliga lintvarningar. Vite-build godkänd i ursprunglig implementationskontroll. Isolerad testserver och separat cache avvecklade.
- Kvarstående verifieringsbegränsning: faktisk urklippsåtkomst på fysiska iOS/Safari- och Android/Chrome-enheter återstår. Webbläsarstöd, tillgängliga representationer, säker kontext och behörigheter avgör möjligheten att läsa bilddata. Filväljaren är reservlösning. Ingen produktionsskrivning, ny uppladdning, server- eller databasändring genomfördes.
- **Status:** 3D.4B är färdigimplementerad och manuellt samt automatiserat godkänd inom testad omfattning. Lokal Git-checkpoint och push är slutgodkända på `9913934`. Se [verifieringsrapporten](README.md#etapp-3d4b--utökade-sätt-att-lägga-till-receptbilder).

#### Verifieringsresultat 3D.1 – Storage och säkerhet

- Isolerad verifiering genomförd och godkänd den 26 december 2026 med Docker 20.10.12, `supabase/postgres:17.6.1.136` (PostgreSQL 17.6), `supabase/gotrue:v2.200.0` och `supabase/storage-api:v1.112.8`. Tre separata containrar på ett internt nätverk utan publicerade portar eller monterade värdkataloger. Supabase CLI behövde inte installeras.
- 28/28 automatiserade kontroller godkända, inklusive autentisering, publik bildvisning, objektinventering, uppladdning, UUID-baserade sökvägar, MIME-begränsning, 1 000 000 byte accepterade, 1 000 002 byte nekade, spärrad överskrivning och fysisk radering samt alternativa kopierings-, flytt- och signeringsoperationer. Ursprungsbildens SHA-256 var oförändrad efter de negativa testerna.
- 5/5 bildinnehållsundersökningar genomförda. Storage accepterade samtliga fem syntetiska nyttolaster deklarerade som WebP: text, JPEG, avkortad WebP, WebP med kodad dimension på 1 601 px och syntetisk EXIF-metadata. De två senare fixturerna konstruerades programmatiskt och avkodades inte oberoende med en bildavkodare. Hämtade byte matchade uppladdningen exakt.
- Kompletterande serverbaserad innehållsvalidering behövs före produktionsinstallation. Den slutliga Storage-behörighetsmatrisen ska förhindra kringgående genom direktuppladdning, signerade uppladdningslänkar och andra skrivvägar. Teknikval och behörighetslösning granskas och godkänns separat.
- Den lokala verifieringen gäller de angivna självhostade tjänsteversionerna. Produktionsdatabasens PostgreSQL 17.12, den hanterade Storage-tjänsten och dess API-gateway ingick inte i testerna.
- Docker-versioner före 28.0.0 har en dokumenterad begränsning kring portpublicering till loopback. Använd därför ett internt nätverk utan publicerade portar för motsvarande isolerade tester. Initiering av reserverade Supabase-roller genomfördes med den lokala testmiljöns `supabase_admin` eftersom `postgres` saknar superuserbehörighet i den använda avbildningen.
- Återanvändbara testskript, policyförslag, syntetisk JPEG-fixtur och faktiskt testresultat finns i [tests/storage](tests/storage/README.md). Inga temporära autentiseringsuppgifter ingår. Produktionsinstallation och implementation av servervalideringen inväntar separat godkännande.
- Kontrollerad avveckling genomförd och verifierad med `KINGAS_STORAGE_CLEANUP_OK`. Exakt tre testcontainrar, ett internt testnätverk, tre oanvända testavbildningar och den verifierade temporära katalogen avvecklades. Ursprungliga Docker-resursidentiteter bevarades: 30 containrar, 12 avbildningar, 33 volymer och 8 nätverk.

#### 3D.1A – Kompatibilitetsverifiering av WebP-avkodning

- Lokal slutkörning med `supabase/edge-runtime:v1.82.0` och `@imagemagick/magick-wasm@0.0.47` gav 19/19 godkända fall. Fem giltiga statiska WebP-bilder avkodades helt och deras RGBA-fingeravtryck matchade referensavkodning. Fjorton negativa fall avvisades, inklusive verkligt avkodningsbara dimensions-, animations- och metadatafixturer samt en skadad komprimerad bildström.
- Användarworkers konfigurerades med 256 MB minne och 2 000 ms CPU-gräns. Representativa bilder samt en bild på 952 748 byte och 1 600 × 1 600 px passerade. Högsta uppmätta avkodningstid cirka 226 ms, högsta totala anropstid cirka 472 ms och högsta observerade summa av JS-heap och externa minnesallokeringar 85,65 MiB. Lokala stickprov, utan separat mätning av faktisk CPU-tid, högsta RSS eller belastning på den hanterade plattformen.
- Den testade WASM-versionen har Apache-2.0-licens och innehåller ImageMagick 7.1.2-37 och libwebp 1.6.0. Magick WASM rekommenderas som teknisk kandidat inför 3D.1B, med fortsatt krav på granskning av relevanta säkerhetsuppdateringar, faktisk produktionspaketering och spärrad kringgång av servervalideringen. Netlify Functions med Sharp är fortsatt godkänt reservalternativ.
- Återanvändbart testunderlag med generator, SHA-256-referensmanifest, testharness, utförda mätningar och dokumenterade resursgränser finns i [tests/storage/edge-compat](tests/storage/edge-compat/README.md). Ingen serverfunktion eller produktionskonfiguration har implementerats. Resultaten inväntar projektägarens granskning.
- Testcontainern, den nyhämtade oanvända avbildningen och den temporära installationen inklusive npm-cache avvecklades med `KINGAS_EDGE_COMPAT_CLEANUP_OK`. Ursprunglig Docker-inventering (30 containrar, 12 avbildningar, 33 volymer, 8 nätverk) och samtliga resursidentiteter bevarades.

#### 3D.1B–3D.1C – Lokal servervalidering och regressionstester

- `upload-recipe-image` är lokalt implementerad med verifierad administratörsidentitet via Auth före bildbearbetning, begränsad kroppsläsning, strikt WebP-struktur och dimensionskontroll, faktisk avkodning, statiska bilder utan metadata samt servergenererad UUID-sökväg. Godkända bildbyte förblir identiska. Felmeddelanden är svenska och osäkert uppladdningsresultat leder inte till omkörning eller radering.
- [Storage-policyunderlaget](supabase/storage/recipe-images-policies.sql) använder restriktiva INSERT-, UPDATE- och DELETE-regler för objekt och bucket samt begränsad objektinventering. Direktuppladdning, signerade uppladdningslänkar och övriga klientstyrda skrivvägar spärras även för administratören. Serverfunktionen utför den enda tillåtna uppladdningen via en servernyckel, med fast bucket och spärrad överskrivning.
- Lokal slutverifiering med isolerade Auth-, Storage-, PostgreSQL- och Edge Runtime-tjänster: 11/11 handler-tester, 64/64 integrationstester och 3/3 VP8L-tester, totalt 78/78. Sex syntetiska giltiga bilder sparades byteidentiskt. Även det avsiktligt breda syntetiska tillåtande policyunderlaget kunde inte kringgå de restriktiva policyerna; TUS-anrop nekades med HTTP 403. Ingen credentialträff i kontrollerade containerloggar.
- [Funktionsdokumentationen](supabase/functions/upload-recipe-image/README.md) innehåller låst Magick WASM-version 0.0.47, kontrollsummor för binärartefakter, konfigurationsförutsättningar och säkerhetsgranskning. Uppdaterad ImageMagick-version, libwebp:s Mux-rapport och aktuella säkerhetsmeddelanden ska slutgranskas inför produktion. Lokal testning verifierar den nåbara WebP-läsvägen med strikta resursgränser, utan att motsvara en fullständig säkerhetsanalys av alla inbyggda bibliotek.
- [Regressionstestunderlaget](tests/storage/upload-verification/README.md) bevarar de faktiskt körda resultaten, syntetiska fixturmanifesten och återanvändbara testskripten. Den lokala kedjan använder PostgreSQL 17.6, Auth v2.200.0, Storage API v1.112.8 och Edge Runtime v1.82.0 med en avgränsad intern gateway. Produktionspaketering, JWT- och API-nyckelkonfiguration, produktionsbucket och policyinstallation genomfördes separat i 3D.1D. Användarflödet och det befintliga receptformuläret integreras i följande utvecklingspaket.

#### 3D.1D – Förberedelser inför produktionsinstallation

- Lokal slutpaketering verifierad den 26 december 2026 med oförändrade funktions- och policyfiler, Magick WASM 0.0.47 och Edge Runtime v1.84.1. Paketet omfattar 16 342 152 byte, inklusive WASM, LICENSE och NOTICE, inom Free-gränsen för lokal paketering på 20 MB. Uppackning verifierade samtliga fyra artefakters SHA-256. Ett riktat anropstest av det faktiska paketet godkände både avvisning av obehörigt anrop och fullständig avkodning samt byteidentisk överföring av syntetisk VP8L. Tidigare 78/78 regressionstester återanvänds.
- Supabase CLI 3.8.0 verifierades lokalt och konfigurationsvalideringen gav noll fel och varningar. Dockerpaketering är standard i denna CLI-version. `--use-api` ska inte användas för detta paket. Den faktiska hanterade runtimeversionen och gatewaykonfigurationen återstår att bekräfta.
- Säkerhetsgranskningen omfattar den nåbara WebP-läsvägen, formatgränser och biblioteksuppdateringar. ImageMagick 7.1.2-38 har säkerhetsrättningar för andra formathanterare; Magick WASM 0.0.47 använder 7.1.2-37 och libwebp 1.6.0. Rapporten om libwebp Mux-skrivvägen har oklar slutlig status. Läsimplementationen granskades separat och kopierar den fasta 10-byte VP8X-chunken efter längdkontroll; animation är spärrad. Fortsatt bevakning av säkerhetsuppdateringar krävs.
- Samtliga tillfälliga paketeringsresurser avvecklade. Ursprungliga 30 containrar, 12 avbildningar, 33 volymer och 8 nätverk verifierade oförändrade. Ingen produktionsinstallation genomförd.
- [Installationsunderlag, skrivskyddade för- och efterkontroller samt återgångsplan](supabase/storage/recipe-images-installation.md) har använts vid den separat godkända produktionsinstallationen.

#### 3D.1D – Produktionsinstallation och verifiering

- 27 december 2026: SQL89 och samtliga fem produktionsförkontroller godkända. PostgreSQL 17.12, inga tidigare bucketar eller Storage-policyer, RLS aktiv och rätt administratörsidentitet. Auth använder ES256 och moderna API-nycklar finns. Data API exponerar `public` och `graphql_public`; befintliga receptbehörigheter bevaras.
- Den nya publika bucketen `recipe-images` begränsas till exakt 1 000 000 byte och `image/webp`, med objektversionering avstängd. Dashboardens 1 MB gav 1 048 576 byte; SQL90 stoppades före policyinstallation. SQL90A bekräftade avvikelsen. Officiell `updateBucket` via befintlig Supabase SDK 2.120.0 korrigerade gränsen med ett enda PUT-anrop; övrig returnerad metadata bevarades. SQL90 och SQL91 genomfördes därefter framgångsrikt, med åtta policyer (sju restriktiva, en tillåtande), rätt administratörsidentitet och noll objekt.
- Lokalt riktat [modernt nyckeltest](tests/storage/bundle-modern-smoke-main.ts) med syntetisk ES256-JWT och moderna nyckelvariabler utan legacy-nycklar godkänt. ESZIP-paketet återskapades byteidentiskt med tidigare referens. Inga ändringar i funktionskoden behövdes.
- `upload-recipe-image` installerad via CLI 3.8.0, ACTIVE, version 1, JWT-verifiering aktiv. De två egna hemlighetsnamnen verifierades. CLI använde Edge Runtime v1.83.0 som lokal bundler; det riktade förpackningstestet genomfördes med v1.84.1. Den faktiskt hostade runtimeversionen och det uppladdade paketets byteidentitet har inte fastställts separat. Det lokala käll- och binärunderlaget var verifierat före och efter deploy.
- Produktionens avvisningsfall 4/4 godkända (HTTP 401, 401, 405, 422), CORS-preflight 4/4 (HTTP 204). SQL91 efter testerna godkänd med noll lagrade objekt och inga andra Storage-policyer. Tillfällig projektavgränsad PAT återkallad. Befintliga recept och produktionsautentisering bevarade.
- Den lokala installationsmiljön avvecklades med `KINGAS_STORAGE_INSTALL_LOCAL_CLEANUP_OK`. Ursprungliga 30 containrar, 12 avbildningar, 33 volymer och 8 nätverk bevarades med exakt resursidentitet. Återanvändbar testkälla, policyskript, konfigurationsmall och låsta artefaktfingeravtryck finns kvar i projektet.
- Positiv produktionsuppladdning av en syntetisk bild, byteintegritet, publik hämtning och faktisk administratörsliståtkomst är därefter godkända. SQL89:s tabell-SELECT kompletterades med faktisk listning av ett existerande objekt. Anonym API-listning spärrades och obehörig autentiserad RLS verifierades med en lokal identitetssimulering i produktionens skrivskyddade SQL-transaktion. En verklig annan autentiserad användares API-session har inte testats.

#### Underlag till 3D.2 – sRGB och ICCP vid lokal WebP-konvertering

- Den första positiva produktionskontrollen stannade före uppladdning (noll försöksanrop). Skrivskyddad diagnostik gav 18/19 godkända kontroller och identifierade ICCP-färgprofilen som webbläsaren bäddade in vid Canvas-export. Administratörslistningen gav HTTP 200 och noll objekt. SQL88 före testet gav 13/13 med ursprungliga datafingeravtryck.
- Den riktade [lokala ICCP-verifieringen](tests/storage/production-positive-icc-check.js) är praktiskt godkänd. Explicit sRGB-canvas, syntetisk 64 × 64 WebP, 586 byte före och 122 byte efter, en borttagen profil, godkänd befintlig serverparser och pixelidentiska avkodade sRGB-värden. `KINGAS_LOCAL_SRGB_WEBP_OK`, noll uppladdningsförsök. Servervalideringen har kvar sitt förbud mot ICCP och övrig metadata.
- Återanvänd samma algoritm för 3D.2: färghantera originalbilden vid avkodning och ritning till en explicit sRGB-canvas, konvertera lokalt till WebP och hantera endast den profil som genererats av denna export. Kontrollera RIFF-längd, chunkgränser, padding och profilflagga. Ta bort ICCP, nollställ endast ICC-biten i VP8X och uppdatera RIFF-längden. Bildens komprimerade nyttolast bevaras. Befintlig WebP-strukturvalidering tillämpas på slutresultatet, inklusive metadata-, animations-, dimensions- och storleksgränser.
- Profilborttagning får inte användas direkt på godtyckliga originalbilder med annan färgrymd. Inför 3D.2 ska den verifierade logiken extraheras till en återanvändbar hjälpfunktion och valideras för färghantering, JPEG/PNG/WebP, transparens, rotation och representativa bilder i stödda webbläsare. Nuvarande pixelidentitet är verifierad för den syntetiska 64 × 64-bilden i den faktiska testwebbläsaren. [WebP-specifikationen](https://developers.google.com/speed/webp/docs/riff_container) och [HTML-standarden](https://html.spec.whatwg.org/multipage/canvas.html#serialising-bitmaps-to-a-file).
- Den [korrigerade fortsättningen](tests/storage/production-positive-continue.js) återskapar den verifierade bilden och använder den ursprungliga testmarkören med noll uppladdningsförsök. Ny spärr hindrar parallell eller upprepad fortsättning. Exakt ett uppladdningsanrop får göras efter separat godkännande. Ursprungliga testfilens SHA-256-avvikelse förklaras helt av avsaknad av avslutande LF; med ett avslutande LF i minnet återfås tidigare referenshash utan kodskillnad.

#### 3D.1 – Slutgodkänd funktionell produktionsverifiering

- `KINGAS_POSITIVE_UPLOAD_VERIFICATION_OK`: exakt en syntetisk WebP uppladdad, 122 byte, 64 × 64 px, publik HTTP 200 med matchande MIME och SHA-256. Administratör hittade exakt objektet, anonym listning HTTP 200 med noll objekt. SQL92 godkänd med simulerad obehörig identitet, aktiv RLS och noll synliga objekt. SQL92A verifierade objektidentitet, byteantal och noll receptreferenser.
- Första borttagningsförsöket stoppades före DELETE. SQL93 bekräftade noll receptreferenser men att `service_role` saknar SELECT för `recipes`, `id` och `image_url` i den befintliga säkerhetsmodellen. Den korrigerade avgränsade lösningen använder modern publishable key för skrivskyddade HEAD-räkningar genom publik receptåtkomst och modern secret key endast för Storage. Syntetiska tester 3/3 godkända; API-fel och faktisk referens stoppade DELETE.
- Korrigerad fysisk avveckling godkänd: HTTP 200 och 15 recept före/efter, HTTP 200 och 0 referenser före/efter, exakt ett `remove()`-anrop samt noll kvarvarande objekt. Publik HTTP 400 med underliggande frånvarostatus 404, `KINGAS_SYNTHETIC_IMAGE_REMOVAL_OK` och `KINGAS_SYNTHETIC_IMAGE_CLEANUP_LOCAL_OK`. Tillfällig nyckelhantering avvecklad, Node-exitkod 0 och 0 oklassificerade rader.
- Slutlig SQL91 10/10 och SQL88 13/13. Bucketen är tom med åtta oförändrade policyer, matchande administratörsidentitet och noll andra policyer. Samtliga 15 ursprungliga recept, 6 privata källor och ursprungliga SHA-256-värden bevarade. [Detaljerad installationsrapport](supabase/storage/recipe-images-installation.md).
- Återstående tillfälliga lokala borttagningsskript och mockfiler avvecklade efter kontroll av exakt katalogidentitet och noll reparse points. `KINGAS_3D1_TEMP_CLEANUP_OK`. Ingen ytterligare Docker-miljö användes vid funktionell produktionsverifiering eller borttagning.
- **Inför 3D.4:** Bevara rollernas separata behörigheter och kontrollera faktiska SELECT-grant före val av referensläsare. Noll träffar ska verifieras med framgångsrik exakt räkning och full synlighet för det avsedda recepturvalet. API-fel, uteblivet antal, osäkert sparresultat eller osäker referensstatus måste stoppa radering. Den praktiska engångsborttagningen utfördes utan samtidig recepthantering; den visar inte atomicitet mellan referenskontroll och fysisk Storage-radering vid samtidiga sparningar. Den framtida rensningen behöver samtidighetssäker koordinering, utan bredare GRANT-behörigheter eller direkta SQL-raderingar ur Storage.
- **Status:** 3D.1 praktiskt genomförd och slutgodkänd, inklusive lokal Git-checkpoint och push till `origin/main` på `1dad661`.
- Kontrollerad avveckling slutverifierad med `KINGAS_UPLOAD_CLEANUP_OK`. Fyra testcontainrar, ett internt nätverk, fyra oanvända testavbildningar och den temporära katalogen inklusive npm-cache avvecklades. Ursprungliga Docker-resursidentiteter bevarades: 30 containrar, 12 avbildningar, 33 volymer och 8 nätverk. Slutlig kontroll fann 0 träffar på syntetiska autentiseringsuppgifter i testloggarna.

#### 3D.2 – Bildval och lokal optimering

- Implementation och manuell verifiering slutgodkända den 27 december 2026 inom testad omfattning. `recipeImageOptimization.ts` kontrollerar format, filstorlek och dimensioner i JPEG-, PNG- och WebP-huvuden före fullständig avkodning. Statiska bilder avkodas med bildrotation och färghantering, ritas till en explicit sRGB-canvas med alfa och optimeras genom begränsade försök från samma avkodade original. Proportioner och transparens bevaras, utan uppskalning eller automatisk beskärning. Originalfilen lämnas orörd.
- Utgående WebP normaliseras med den verifierade ICCP-metoden från 3D.1. Endast en profil som genererats av sRGB-exporten tas bort, med kontrollerade RIFF-gränser, flaggor och längder. Serverns befintliga `webp.ts` återanvänds via Vites modulimport och dess bytes är oförändrade. Lokal strukturvalidering kompletterar den tidigare verifierade servervalideringen vid kommande uppladdning.
- `useRecipeImageDraft` hanterar optimerad blob, filstorlekar, dimensioner, lokal förhandsgranskningsadress samt avbrott och fel. En försenad bearbetning kan inte skriva över ett nyare val. Föregående lyckade bildval behålls vid misslyckat byte; ångra rensar det lokala valet och återställer befintlig bildvisning. Lokala objekt-URL:er frigörs vid byte, ångra eller avmontering.
- Bildvalet integreras i befintliga `RecipeForm` med återanvänd knappkomponent, alt-textfält och kontroll av osparade ändringar. Vald bild och pågående optimering spärrar sparning i 3D.2. Bildväljarens knappar har kompakt vertikal padding, minst 28 px höjd och bibehållen klickyta, rundning och fokus. Optimerad status visas med grön bock och kontrastanpassad grön text, med tillgänglig statusannonsering.
- Automatiserade resultat: 9/9 i [bildoptimeringstesterna](tests/etapp3-image-optimization.test.mjs), 11/11 riktade syntetiska Chrome-kontroller och 66/66 relevanta befintliga regressionstester. Faktisk transparens i PNG och WebP, EXIF-rotation, bildstorlek, originalintegritet, sparspärr, bevarad bild vid fel, ångrat val och ignorerad försenad avkodning verifierades i Chrome. TypeScript och Vite-build godkända före slutliga designjusteringar; de nio bildtesterna, lint och whitespace godkända efter justeringarna. Lint: 0 fel, 8 befintliga varningar, inklusive en oanvänd ImageMagick-import från 3D.1.
- Manuellt godkända kontroller: automatisk optimering, förhandsgranskning och filinformation, byt bild, ångra bildval, felaktigt format, responsivitet på iPhone SE, iPad Mini och laptop, tangentbordsnavigering, synligt fokus och Enter. Kompakt knappdesign och grön status granskades både med och utan vald bild. Transparens och rotation verifierades i de automatiserade webbläsartesterna; ingen separat manuell verifiering av dessa egenskaper redovisas.
- Isolerad Admin-miljö med ett syntetiskt recept, syntetisk administratör, mockad Supabase-klient och spärrade externa anslutningar avvecklad. Port 5174 har ingen lyssnande server, den temporära katalogen med Vite-cache, testskript och webbläsarprofiler är borttagen, och den ordinarie servern på 5173 är bevarad. Ingen produktionsuppladdning, produktionsändring eller nytt beroende.

#### Återanvändning inför 3D.3 – Uppladdning och receptsparning

- Återanvänd den färdiga optimerade WebP-blobben från bildutkastet direkt vid uttrycklig sparning, utan en andra omkomprimering. Använd befintlig administratörssession och den installerade `upload-recipe-image`-funktionen med dess verifierade servervalidering. Behåll gränserna och skillnaden mellan lokal förhandsgranskningsadress och serverns bekräftade publika bildadress.
- Behåll validering av recept och alt-text, utkastets osparade tillstånd och skrivlåset. Samordna uppladdning och befintlig RPC-sparning så att fel och osäkra svar inte automatiskt upprepas. Bevara tidigare bildreferenser tills sparresultatet är bekräftat. Byt aldrig ut den lagrade adressen mot en lokal objekt-URL.
- Samtidiga sparningar i samma Admin-vy skyddas av befintligt skrivlås, och Web Locks samordnar sparningar mellan flikar på samma origin där webbläsaren stöder API:t. Färsk recept- och källkontroll före uppladdning och före RPC upptäcker observerade ändringar. Web Locks är valfritt; sparning fungerar även utan stödet. RPC-funktionerna saknar atomisk villkorad versionskontroll, vilket innebär att samtidiga redigeringar från olika origin, webbläsare eller enheter fortfarande kan konkurrera mellan kontroll och skrivning. Osäkra resultat får därför inte medföra automatisk omkörning eller fysisk bildradering. En ny kontrollhämtning ska verifiera hela det förväntade receptet och relevant privat källa.
- Fysisk radering av bilder och samtidighetssäker referenskoordinering hanteras i 3D.4 enligt tidigare säkerhetskrav. Återanvänd de godkända testerna från 3D.1 och 3D.2 och komplettera med riktade tester av uppladdnings- och sparflödet.
- **Status:** 3D.2 är slutverifierad inom godkänd omfattning, inklusive lokal Git-checkpoint och push till `origin/main` på `84bff97`.

#### 3D.3 – Uppladdning och receptsparning

- Implementation och verifiering slutgodkända den 28 december 2026. En enda befintlig sparknapp samordnar receptvalidering, privata källor, lokal WebP-blob, säker bilduppladdning och befintligt RPC-sparflöde. `recipeImageService.ts` skickar rå WebP med användarens JWT och publishable key, verifierar status, exakt objektsökväg, projektets publika bildadress, storlek och dimensioner. Inga servernycklar i frontend. `recipeSaveWorkflow.ts` återanvänder befintliga form- och källkontroller före uppladdning och före RPC; efter nytt bildval kontrolleras hela receptet och relevant privat källa genom kontrollhämtning.
- Uppladdningscachen behåller bekräftad adress endast för samma oförändrade blob och dimensioner. Vid känd RPC-avvisning kan ett uttryckligt nytt försök återanvända den bekräftade uppladdningen. Osäkra uppladdningssvar kan innebära överblivna bilder med okänd objektsökväg; ingen automatisk omkörning. Vid osäker receptskrivning verifieras hela förväntade receptinnehållet, inklusive taggmängd, skapandetid, exakt bildreferens och privat källa. Vid utebliven verifiering är sparningen spärrad tills resultatet kontrollerats. Osäker CREATE kan efter godkänd kontroll av frånvaro få ett uttryckligt nytt försök med samma ID och skapandetid; osäker UPDATE får inte automatiskt upprepas. Formulär och lokalt bildutkast bevaras vid fel. Den tillfälliga sparspärren från 3D.2 är ersatt av den integrerade sparningen, med spärr under pågående optimering och skrivning samt tillgängliga svenska statusmeddelanden.
- Automatiserade tester: 23/23 nya [sparflödestester](tests/etapp3-image-save.test.mjs), 75/75 relevanta befintliga regressionstester och 8/8 funktionella Chrome-kontroller. TypeScript, lint, Vite-build och whitespace godkända; 0 lintfel, 8 befintliga varningar och befintlig Vite-paketstorleksvarning. Serverfunktionens tidigare verifierade `index.ts`, `handler.ts` och `webp.ts` har matchande SHA-256. Manuella isolerade kontroller: 7/7, inklusive CREATE/UPDATE, sparning utan nytt bildval, avvisad uppladdning, återanvändning av bekräftad bild efter RPC-fel och verifiering av ändrad beskrivning och bild vid osäkert RPC-resultat utan ytterligare skrivförsök. Responsivitet på mobil, iPad och laptop samt tangentbordsnavigering godkända.
- Avgränsad funktionell produktionsverifiering: ett syntetiskt recept, exakt en bilduppladdning HTTP 200, CREATE HTTP 200 med egen bild och UPDATE HTTP 200 utan ny bilduppladdning. Den ändrade beskrivningen och bildreferensen verifierades. SQL94 identifierade ett objekt och en receptreferens; ett felskrivet recept-ID (`b92b` i stället för `c92b`) gav en falsk avvikelse. SQL94A bekräftade korrekt recept-ID, titel och noll privata källor. DELETE HTTP 200 med exakt rätt testrecept-ID. Slutlig SQL88 13/13 med 15 ursprungliga recept, 6 privata källor och båda tidigare SHA-256-fingeravtrycken oförändrade. Ingen fysisk bildborttagning. Se [slutrapporten](README.md#etapp-3d3--uppladdning-och-receptsparning).
- Den isolerade Admin-testmiljön på port 5174 med egna syntetiska recept, simulerad Storage, felalternativ och anropsräknare har avvecklats tillsammans med tillfällig Vite-cache, testskript och webbläsarprofil. Ordinarie utvecklingsserver på port 5173 är verifierat bevarad.
- **Registrerat kvarvarande syntetiskt objekt inför 3D.4:** bucket `recipe-images`, Storage-ID `1267aaac-2fe8-41e2-8b58-0dd144c194c1`, sökväg `recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp`, 82 byte, 2 × 2 px, MIME `image/webp`. Tillhörde testreceptet `c2f5e98b-c92b-43a0-9ef0-c31eb3b0d8c5` (borttaget). En receptreferens verifierades före receptets borttagning; aktuell referensstatus och objektidentitet ska kontrolleras inför rensning. Ingen separat fysisk borttagning genomfördes.
- **Återanvändning inför 3D.4:** behåll det verifierade uppladdnings- och RPC-flödet, exakt kontroll av sparat innehåll och bildreferens, tydlig åtskillnad mellan säker avvisning och osäkert resultat samt cachens koppling till den oförändrade bilden. Fysisk radering kräver verifierad aktuell referensstatus och samordning mot nya referenser även vid flera Admin-flikar, webbläsare och enheter. Web Locks täcker endast samma origin med API-stöd; databasens RPC saknar villkorad versionskontroll och uppladdning samt receptskrivning sker separat. Ett objekt kan vara publikt tillgängligt före bekräftad receptsparning. Osäkra uppladdningar och avbrutna sparflöden kan lämna överblivna objekt. Ingen bild får raderas på grundval av enbart en tidigare kontroll eller ett osäkert resultat. Bevara 3D.1:s separata behörigheter och verifierade Storage-policyer.
- **Status:** 3D.3 är slutverifierad inom godkänd omfattning, inklusive lokal Git-checkpoint och push till `origin/main` på `184574e`. Produktionsverifieringen omfattar CREATE med egen bild och UPDATE utan ytterligare uppladdning; bildbyte med ny uppladdning och negativa fall verifierades isolerat. Det separata UX-paketet [Tillbaka till receptlistan](#ux-förbättring--tillbaka-till-receptlistan) genomfördes därefter före 3D.4.

#### 3D.4 – Bildbyte, borttagning och överblivna bilder

- Receptformuläret har en gemensam sparknapp, neutral reservbild, tillgänglig alt-text och möjlighet att ångra ursprunglig bildreferens och alt-text. Bildhantering i Admin visar inventeringens totalsiffror, miniatyrbilder, receptlänkar, statusfilter, kompakta färgkodade bildkort, serverberäknad skyddstid och synkroniserad paginering 15/30/60/Alla. Övre och nedre tillbaka-länkar bevarar recepturvalet. Samtliga responsiva design- och tillgänglighetskontroller är godkända.
- Serverbaserad referenskoordinering med privat schema, beständiga reservationer, 24 timmars skyddstid och förnyad identitets- och referenskontroll före borttagning. Osäkra resultat och väntande granskningar förblir spärrade även efter skyddstiden. Reserverade och borttagna egna bildsökvägar återanvänds aldrig. Fysisk rensning sker uttryckligen via serverfunktionen, utan direkt klientradering eller utökade breda behörigheter. Externa och lokala bilder omfattas enbart av referenshanteringen. Automatisk fysisk rensning ingår inte.
- Lokal verifiering: 65/65 riktade applikations- och HTTP-tester, 32/32 PostgreSQL-kontroller, 10/10 installations- och återgångskontroller, 35/35 SQL95/97-kontroller och 7/7 ESZIP-smoketester. Manuella tester 6/6, inklusive syntetisk rensning från 65 till 64 bilder, responsivitet på iPhone SE, iPad Mini och laptop samt tillgänglighet. Samtliga ursprungliga Docker-resurser bevarades efter avveckling.
- Produktion: godkända SQL88/91/95 före installation, atomisk SQL96 och SQL97 med fyra exakt matchande referensfingeravtryck. Godkänd faktisk PostgREST-åtkomst med modern servernyckel. `upload-recipe-image` version 2 och `manage-recipe-images` version 1 är installerade med JWT-verifiering; temporär PAT återkallad. Funktionell produktionsverifiering 8/8 och korrekt visuell skyddsstatus. Den godkända testbilden från 3D.3 (82 byte, registrerat objekt-ID och sökväg) raderades via Admin efter passerad skyddstid och godkänd SQL98, med en enda bekräftelse. SQL99 bekräftade permanent spärrad sökväg och tom bucket; publik hämtning gav HTTP 400 med Storage-status 404. Slutlig SQL91 10/10 och SQL88 13/13 med 15 ursprungliga recept, 6 privata källor, 0 föräldralösa källor, 15 tomma tagglistor och oförändrade datafingeravtryck.
- Kvarstående avgränsningar: Ingen ny positiv produktionsuppladdning med version 2 eller separat ny obehörig Auth-användare genomfördes; motsvarande positiva uppladdnings- och behörighetsfall verifierades isolerat. Privilegierade åtgärder direkt via Dashboard eller servernyckel måste samordnas separat. Externa omdirigeringar kan inte verifieras av databasen. Tidigare begränsning kring samtidiga redigeringar av övriga receptfält kvarstår. Bildbackup och återställning av Storage ingår i Etapp 5.
- **Status:** samtliga praktiska lokala och produktionsmoment godkända den 29 december 2026 inom avgränsad omfattning. Git-checkpoint och push slutgodkända på `5db137c`. Därefter genomfördes 3D.4B. Se [slutrapporten](README.md#etapp-3d4--bildbyte-borttagning-och-överblivna-bilder) och [tekniskt underlag](supabase/storage/recipe-image-lifecycle.md).

#### 3D.5 – Samlad slutverifiering av Etapp 3D

- Samlad kravuppföljning genomförd den 31 december 2026 på applikationsversion `9913934`. Samtliga bildvals-, optimerings-, uppladdnings-, receptsparnings-, livscykel-, säkerhets-, responsivitets- och tillgänglighetskrav är verifierade inom tidigare godkänd omfattning. Se [samlad slutrapport för alla sex paket](README.md#etapp-3d5--samlad-slutverifiering).
- Den nya tekniska slutkontrollen omfattade alla elva applikationstestsfiler och båda isolerade HTTP-handler-testsfilerna. Node rapporterade 186/186 godkända poster, inklusive Etapp 1 och 2:s skriptposter med 28/28 respektive 43/43 delkontroller. Detta motsvarar 255 enskilda fall efter att de två skriptposterna ersatts med delkontrollerna. TypeScript och Vite-build godkända, lint 0 fel och åtta tidigare dokumenterade varningar, befintlig Vite-paketstorleksvarning, whitespace godkänd.
- Genomgången bekräftar att 3D.4B inte ändrade `supabase/` eller `tests/storage/` jämfört med 3D.4. Samtliga tidigare praktiska lokala och produktionstester återanvänds enligt deras avgränsningar. Senaste produktionsreferensen är SQL97 samt godkänd SQL99, publik bildfrånvaro, SQL91 10/10 och SQL88 13/13 från den 29 december. 15 recept, 6 privata källor, 0 föräldralösa källor, 15 tomma tagglistor och båda ursprungliga datafingeravtrycken bevarades; åtta Storage-policyer och tom bucket verifierades. Ingen ny produktionskontakt, provåterställning eller tillfällig Docker-miljö behövdes i 3D.5.
- Dokumenterade begränsningar kvarstår: fysisk urklippsåtkomst på iOS/Android, faktisk annan autentiserad användares API-session i produktion, positiv produktionsuppladdning med version 2, hostad runtimeversion och installerat pakets byteidentitet, fortsatt biblioteksbevakning, publik åtkomst före bekräftad sparning, separata skrivoperationer, samtidiga redigeringar av övriga receptfält, externa omdirigeringar samt separat samordning av privilegierade åtgärder. Ingen automatisk fysisk rensning.
- Etapp 5 ska inkludera separat krypterad Storage-backup med bildfiler och metadata samt manifest för objektens sökvägar, storlekar, MIME-typer och SHA-256. Provåterställningen ska verifiera kopplingen mellan bildfiler och recept och beakta livscykelregistrens beständiga spärrar och väntande reservationer. Samtliga tidigare backupmål och integritetskrav bevaras. Automatisk backup och fullständig verifierad provåterställning med bilddata återstår till Etapp 5.
- **Status:** samtliga slutkontroller godkända. Gemensam dokumentationscheckpoint och push slutgodkända på `2203b01` den 31 december 2026. Därefter genomfördes Etapp 3C – Timer och förbättrad matlagningsupplevelse.

Återanvänd befintliga komponenter och funktioner. Nya beroenden, ändringar i produktionsdatabas, Storage, abonnemang eller befintliga receptbilder kräver separat godkännande. Testmiljöer ska använda syntetiska data och vara avgränsade från produktionen.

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

### UX-förbättring – Tillbaka till receptlistan

Genomförd och verifierad som separat mindre paket efter avslutad 3D.3 och före 3D.4 den 28 december 2026. Lokal Git-checkpoint och push inväntar separat godkännande.

- Tillbaka-länken har vänsterpil, diskret lila design med samma formspråk som Admin, synlig fokusmarkering och semantisk länknavigering. Högerjusterad på samma rad som brödsmulorna på laptop och iPad när utrymmet räcker, och egen högerjusterad rad på mobil. Recepttitel, beskrivning och befintliga receptåtgärder bevaras, liksom kompakt A4-utskrift där tillbaka-länken döljs.
- Hela tidigare URL-baserade recepturvalet bevaras, inklusive sökning, kategori, underkategori, tillfälle, svårighetsgrad, taggar, sortering, sidstorlek och sida. Favoritlistan har länktexten Tillbaka till favoriter. Startsidan och direktbesök leder till Alla recept. Global sökning utanför receptkatalogen leder till aktuellt sökurval. Kategorier och tillfällen via katalogen återställer det filtrerade urvalet. Delningsfunktion och receptets direkta URL bevaras.
- `recipeReturnNavigation.ts` validerar återgångsmålet och återanvänder Router-tillstånd. Historikåtergång används när webbläsarens Navigation API kan bekräfta föregående interna adress. Om det inte kan verifieras används en intern länk till exakt recepturval och befintlig PageScroll med tidigare historiknyckel när positionen är tillgänglig. Ingen ytterligare lagringsnyckel, externa återgångsmål eller nya beroenden.
- 98/98 riktade automatiserade tester godkända, inklusive fyra nya kontroller av återgångsmål och scrollåterställning. 11/11 funktionella Chrome-kontroller, tre automatiserade responsiva placeringskontroller och dold länk vid utskrift godkända. TypeScript, Vite-build och whitespace godkända med 0 lintfel, 8 befintliga varningar och befintlig Vite-paketstorleksvarning. Samtliga 6/6 manuella testmoment på laptop, iPad Mini och iPhone SE är godkända, inklusive recepturval, sida, scroll, favoriter, direktbesök, tangentbordsnavigation och fokus. Se [slutrapporten](README.md#tillbaka-till-receptlistan--verifierad-ux-förbättring).
- **Separat Adminjustering:** Samtliga sex kolumnrubriker i recepttabellen vänsterjusteras med `text-align: start` och behåller den befintliga gemensamma cellpaddingen. Kolumnrubriker och innehåll linjerar, med bevarade kolumnbredder, radavstånd, färger, knappar och horisontell scroll. Visuellt godkänd och whitespacekontrollerad efter de automatiserade återgångstesterna. Egen commit.
- Isolerad testmiljö med 200 syntetiska recept, port 5174, separat Vite-cache, tillfälliga testskript och webbläsarprofiler avvecklade. Port 5173 bevarad. Ingen produktionsändring. Det kvarvarande syntetiska bildobjektet från 3D.3 bevaras inför 3D.4.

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

Implementerade och godkända funktioner:

1. Timer under ingredienserna.
2. Separata ovala timerknappar under tillagningsinstruktioner med relevanta identifierade tillagnings- och väntetider på minst fem minuter, med direktstart och tydlig koppling till steg. Flera kvalificerade tider kan startas separat. Originaltext och checklistefunktion bevaras, inga oavsiktliga dubbletter. Kortare eller andra tidsintervall hanteras med manuell timer.
3. Automatisk tolkning av svenska tidsangivelser, inklusive sekunder, minuter, timmar, sammansatta tider, ungefärliga tider, decimaler och intervall. Intervall startar på lägre värdet. Temperaturer, portionsantal, ingrediensmängder och otydliga tidsuttryck ska inte skapa timers.
4. Flera samtidiga, oberoende manuella och receptbaserade timers.
5. Starta, pausa, återuppta och återställa varje timer. Ny manuell timer är redo med fem minuter; manuella justeringar före start ställer in starttiden. Återställ stoppar nedräkningen och återgår till inställd starttid i redo-läge. Justering under nedräkning eller paus påverkar återstående tid.
6. Kort, behaglig ljudsignal med tre mjuka toner under knappt en sekund, en gång per avslutad nedräkning. Tyst under nedräkning samt vid start, paus, återställning och justering så länge timern inte går i mål. Grön bock och Klar! vid avslut; timern ligger kvar tills den återställs eller tas bort.
7. Korrekt nedräkning utifrån sluttid även vid flikbyte så länge receptsidan finns kvar. Bevarande vid omladdning och navigering bort från receptet utvärderas separat. Dokumentera webbläsarnas begränsningar vid bakgrundskörning, låst mobil och viloläge.
8. Responsiv, kompakt och tillgänglig design med semantiska knappar, tangentbordsstöd, synligt fokus, god färgkontrast och tillräckliga klickytor. Statusannonsering utan uppläsning varje sekund.
9. Timersektion, timerknappar och förloppsindikatorer döljs vid utskrift. Ursprunglig instruktionstext och kompakt A4-layout bevaras.
10. Manuell tidsjustering en minut per klick med lila, ramlös minus- och plusknapp på respektive sida om HH:MM:SS. Tiden kan ändras före start, under nedräkning och vid paus; en pågående timer som minskas till noll avslutas. Receptets sparade tid förändras aldrig.
11. Individuell borttagning med befintlig tillgänglig bekräftelsedialog. Avbryt bevarar timern; Stäng timer avslutar och tar bort enbart vald timer och avbryter eventuell framtida ljudsignal. Andra timers fortsätter.

Godkänd design och användarupplevelse:

- Timersektionen har det tillgängliga namnet Matlagningstimer utan synlig rubrik eller omgivande kort. Befintlig tvåkolumnslayout på laptop och enkolumnslayout på mobil och iPad. Aktiva och avslutade timers visas som separata kompakta temaanpassade kort med rundade hörn.
- Kompakt tid med moderna tabulära siffror utan överstruken nolla, minus och plus utan ram eller bakgrund i normaltillstånd, samt tunn grön horisontell förloppsindikator på cirka 4–5 px med rundade ändar. Förloppet tar hänsyn till manuella justeringar.
- Tre knappar på samma rad när utrymmet räcker, i ordningen Återställ, Starta/Pausa, Ta bort med ikon och text bredvid varandra. Återställ och Ta bort har lila ikon och text utan synlig ram eller bakgrund i normaltillstånd; den ovala huvudknappen är grön med vit text. Pausad timer visar Starta. Starta/Pausa, Ny timer och timerknapparna i instruktionerna har cirka 2 px visuell vertikal padding samt större tryckytor på pekskärmar.
- Starta timer: 25 min (exempel) med timerikon, lila kontur och liten vertikal padding visas endast vid relevanta tillagnings- och väntemoment på minst fem minuter, exempelvis gräddning, kokning, sjudning, jäsning, vila, kylning, frysning och marinering. Befintlig svensk tidstolkning bevaras. Knapparna är självständiga semantiska kontroller och bockar inte av tillagningssteget.
- En centrerad kompakt oval + Ny timer-knapp med timerikon, lila text och tunn lila kontur på transparent bakgrund placeras under timerkorten. När inga timers finns eller när den sista tas bort återstår endast denna knapp direkt under ingredienskortet.
- Dialog med rubriken Vill du stänga timern?, texten Nedräkningen avslutas och timern tas bort., Avbryt som diskret konturknapp och Stäng timer som fylld lila knapp. Återanvänd dialogens Escape, tangentbordsnavigation och fokusåterställning med ovala knappar.

Återanvänd befintliga komponenter, funktioner och designvariabler, mobile-first, logiska CSS-egenskaper och korta svenska kodkommentarer. Ingen ny lagring, beroenden, databaskoppling eller produktionsändring. Riktade automatiserade tester och en gemensam isolerad manuell verifiering på iPhone SE, iPad Mini och laptop. Faktiskt ljud i bakgrund och på låst enhet begränsas av webbläsaren/operativsystemet; visuell status och korrekt sluttidsbaserad nedräkning kvarstår vid återgång till fliken.

#### Slutverifiering Etapp 3C

- Samtliga elva timerkrav och den gemensamma kompakta dialogdesignen är manuellt godkända den 1 januari 2027 inom testad omfattning. Verifieringen omfattar det minimalistiska tomläget, timerförslag på minst fem minuter, flera samtidiga timers, start, paus, återställning, plus/minus, förloppsindikator, Klar!, flikbyte, tyst nedräkning, faktisk avslutningssignal med tre toner samt avbruten och bekräftad borttagning. Responsivitet är godkänd på laptop, iPad Mini och iPhone SE i webbläsarens responsiva testmiljö. Tangentbordsnavigation, fokus och utskriftsförhandsgranskning godkända.
- Gemensam dialogdesign: ConfirmDialog och delningsdialogen återanvänder `dialog.module.css` med 16/24 px dialogpadding, 8 px avstånd och 4 px knapp-padding. Favoritrensningen använder ConfirmDialog med bevarad uttrycklig bekräftelse. Övriga befintliga ConfirmDialog-anrop får samma design. Den manuella verifieringen omfattar timerdialogen, delningsdialogen och favoritrensningsdialogen. Automatisk kontroll verifierade även fokusfälla, Escape, mörkt tema, tryckyta, kopiering, avbryt och bekräftad lokal favoritrensning.
- Tidigare godkända riktade resultat: ursprunglig implementation 50/50 Node-tester och 12/12 isolerade webbläsarkontroller; minimalistisk design och timerfilter 15/15 och 10/10; kompakta knappar och ljud 13/13 och 8/8; gemensam dialogdesign 8/8 och 11/11. Omgångarna överlappar och ska inte summeras till ett antal unika testfall. Ljudmotorns anrop och avslut testades syntetiskt; faktisk ljudupplevelse godkändes därefter manuellt.
- Samordnad slutkontroll med alla tolv applikationstestsfiler: 174/174 Node-poster inklusive Etapp 1 och 2:s skriptposter med 28/28 respektive 43/43 enskilda fall, motsvarande 243/243 enskilda applikationstestfall. TypeScript, Vite-build, lint och whitespace godkända (åtta befintliga lintvarningar och befintlig Vite-paketstorleksvarning). De tidigare godkända server- och produktionsresultaten från Etapp 3D återanvänds; server- och databasfiler har inte ändrats.
- Kvarstående avgränsningar: timerstatus finns endast under receptsidans livslängd; omladdning och navigering bort från receptet avslutar den lokala timerhanteringen. Timerförslag baseras på svensk regelbaserad tolkning; otydliga uttryck och kortare tider hanteras med manuell timer. Tidsvisningen stöder upp till 99:59:59. Ljudet kan fördröjas eller utebli vid låst mobil, viloläge, avbruten ljudkontext eller browserbegränsningar. Fysisk iOS-/Android-enhet och låst skärm har inte verifierats separat.
- Isolerad testserver på port 5174, separat Vite-cache och tillfälliga webbläsarprofiler avvecklade. Port 5173 lämnad orörd. Ingen ny produktionskontroll eller produktionsändring, databasändring eller något nytt beroende.
- **Status:** implementation och verifiering godkända inom testad omfattning. Slutrapport och Git-checkpoint inväntar godkännande. Se [slutrapporten](README.md#etapp-3c--timer-och-förbättrad-matlagningsupplevelse).

### Etapp 3C.1 – Tips och praktiska matlagningsråd (verifierat)

Godkänd målbild för nästa separata förbättringspaket efter Etapp 3C och före Etapp 4:

- Ett frivilligt receptfält Tips, separat från befintliga Serveringstips, för tillagningsknep, alternativa ingredienser, förvaring och infrysning.
- Ett frivilligt textfält i Admin direkt efter Serveringstips och före Receptkälla, med sektionsrubriken 6. Tips (Valfritt) och fältetiketten TIPS. Tips visas på receptdetaljsidan efter Serveringstips. Radbrytningar bevaras.
- Ljusgrön, temaanpassad bakgrund, rundade hörn och en liten glödlampsikon. Plus och minus utan ramar till höger. Texten är synlig från början och kan fällas ihop.
- Hela tipsraden ska vara klickbar med en semantisk kontroll, tydligt tillgängligt öppet/stängt tillstånd, tangentbordsnavigation och synligt fokus.
- Ingen tipssektion visas när receptet saknar tips. Hela tipstexten visas vid utskrift oavsett öppet eller ihopfällt läge.
- Responsiv, kompakt design enligt befintliga designprinciper.
- Utvärdera nödvändig databasstruktur, recepttyper, datakonvertering, validering, RPC-sparfunktioner och eventuell receptimport i detaljplaneringen. Befintliga recept, privata receptkällor och säkerhetsregler ska bevaras.

Implementation är godkänd. En nullable textkolumn, bakåtkompatibla CREATE-/UPDATE-RPC:er och försiktig import av uttryckliga praktiska tips bevarar äldre recept och separata Serveringstips. Utelämnat tipsfält vid UPDATE bevarar befintligt värde; null eller tom text rensar det. Produktionsmigrationen genomfördes efter separat godkännande och verifierad återställningsberedskap.

Samtliga fem manuella testmoment är godkända i isolerad miljö. Verifieringen omfattar tipssektionens design, placering och radbrytningar, tomma tipsfält utan tom yta, redigering, sparning, återöppning och rensning, syntetisk receptimport med åtskilda Serveringstips, Tips och privat Receptkälla, mobil, iPad och laptop, tangentbordsnavigation med Enter och mellanslag, synligt fokus, mörkt tema samt utskrift av hela tipstexten även i ihopfällt läge med dolda interaktiva kontroller.

Aktuella produktionsförkontroller den 1 januari 2027 är godkända: SQL88 13/13, SQL100 22/22 och 4/4 tidigare säkerhets- och RPC-fingeravtryck. Den avgränsade SQL101-exporten av bildlivscykelregistrets fullständiga metadata är krypterad med AES256 utanför Git, byteexakt verifierad efter dekryptering och matchar samtliga tre SQL100-fingeravtryck. Tillfällig GnuPG-miljö är avvecklad. Den historiska backupen och senare migrationsunderlag tillsammans med SQL101 godkändes som tillräcklig återställningsberedskap inom migrationens omfattning. [Återställningsunderlag och verifieringsrapport](supabase/storage/recipe-tips-recovery.md). Fullständig automatiserad backup och provåterställning kvarstår i Etapp 5.

- Produktionsmigration SQL102 genomfördes framgångsrikt. SQL103 godkänd 31/31, tre exakt matchande RPC-funktionskroppar, oförändrade ACL-/policyfingeravtryck 3/3 och bildlivscykelfingeravtryck 3/3. SQL103A bekräftade exakt historiskt RPC-fingeravtryck med CRLF i samtliga tre tidigare funktionskroppar och förklarade därmed den ursprungliga rekonstruktionsavvikelsen. SQL104:s fullständiga JSON-resultat är granskat och godkänt 13/13 med båda tidigare SHA-256-fingeravtrycken exakt matchande. Samtliga 15 ursprungliga recept, 6 privata källor, 0 föräldralösa källor, tomma tagglistor och NULL tips är bevarade. Storage-bucketen är tom och den permanenta sökvägsspärren oförändrad.
- Automatiserade kontroller: 158/158 applikations- och relevanta regressionstestfall, inklusive sex nya tipstester; 20/20 isolerade PostgreSQL-kontroller; riktade SQL103-kontroller 6/6 och SQL103A-kontroller 4/4, exportvalidering 5/5 och GnuPG-syntetisk krypterings-/dekrypteringskontroll godkända. Riktad kontroll av Adminrubrik och fältetikett godkänd. TypeScript, Vite-build och whitespace godkända, 0 lintfel och 8 befintliga varningar samt befintlig paketstorleksvarning.
- Isolerade funktionella skrivtester och manuella kontroller genomfördes med syntetiska recept; produktionens godkända verifiering omfattar migration och skrivskyddade efterkontroller. Ingen separat funktionell produktionsskrivning med tips eller offentlig deploy ingick. Den isolerade manuella testmiljön på port 5174 med tillhörande Vite-cache avvecklades; port 5173 bevarades. Samtliga använda isolerade Docker-testresurser avvecklades med oförändrad ursprunglig inventering.
- **Status:** Etapp 3C.1 är implementerad och verifierad inom godkänd omfattning. Slutrapport, Git-checkpoint och push är godkända av projektägaren. Nästa separata paket är 3C.2. Se [slutrapporten](README.md#etapp-3c1--tips-och-praktiska-matlagningsråd).

### Etapp 3C.2 – Kompakta avslutade tillagningssteg (verifierat)

- När ett tillagningssteg markeras som klart fälls instruktionen automatiskt ihop. Endast grön bock och texten Steg 1, Steg 2 osv. visas.
- Befintlig beige bakgrund tonas mjukt nedåt mot receptkortets bakgrund med en diskret färgövergång.
- Klick på ett avslutat steg avmarkerar och öppnar instruktionen igen. Avmarkera alla återöppnar samtliga steg.
- Redan startade timers fortsätter oberoende av om steget är ihopfällt.
- Oavslutade steg behåller befintlig design. Alla instruktioner visas vid utskrift.
- Temaanpassning, responsivitet och tillgänglighet bevaras, utan onödiga animationer eller nya färger.

Implementation i befintliga CookingSteps och dess CSS-modul återanvänder checklistans checkbox, stegräknare och återställningsfunktion. Avklarade steg får en grön bock, kompakt sammanfattning och en toning från befintlig bakgrundsfärg till receptkortets yta. Endast skärmläget fäller ihop instruktion och timerknappar. Vid utskrift visas instruktionerna i sin helhet. Timerhanteringen ligger kvar på receptsidan och påverkas inte av stegets status.

- Verifiering den 2 januari 2027: 11/11 automatiserade webbläsarkontroller och 5/5 riktade applikationsregressionstester godkända. TypeScript, Vite-build och whitespace godkända; 0 lintfel, 8 befintliga varningar och befintlig paketstorleksvarning.
- Samtliga 4/4 manuella testmoment godkända: design, ihopfällning, återöppning, stegräknare, fortsatt nedräkning, Avmarkera alla, tangentbordsstöd, synligt fokus, utskrift, mobil, iPad, laptop samt ljust och mörkt tema.
- Den isolerade testmiljön på port 5174, egen Vite-cache och separata Chrome-testprofiler är avvecklade. Port 5173 är verifierat bevarad. Endast frontend har ändrats; inga databas- eller produktionsändringar.
- **Status:** implementation och verifiering godkända inom testad omfattning. Slutrapport och Git-checkpoint inväntar godkännande. Se [slutrapporten](README.md#etapp-3c2--kompakta-avslutade-tillagningssteg).

### Etapp 3C.3 – Ingredienser per tillagningssteg (planerat)

Syftet är att minska behovet av att scrolla mellan ingredienslistan och tillagningsstegen under matlagningen.

- Valfritt antal ingredienser kan kopplas till varje tillagningssteg. De visas diskret under instruktionen med en tunn avdelare.
- Ingredienserna visas efter varandra, separerade med kommatecken, exempelvis 3 st ägg, 2 dl strösocker, 1 tsk vaniljsocker.
- Något mindre men tydligt läsbar text, kompakt vertikalt mellanrum och naturlig radbrytning på smala skärmar, helst mellan ingredienserna. Ingen horisontell scrollning.
- Automatisk portionsomräkning med samma beräkningslogik som ingredienslistan. Stöd för delmängder, exempelvis 100 g av receptets totalt 200 g choklad.
- Koppling till befintliga ingredienser via Admin, utan onödig duplicering av mängder. Ingen automatisk gissning av ingrediensmängder.
- Ingen avdelare eller tom yta om steget saknar kopplade ingredienser.
- Ingredienserna fälls ihop tillsammans med avslutade tillagningssteg. Samtliga kopplade ingredienser visas vid utskrift.
- Befintlig timerfunktion, färgpalett och formspråk bevaras. Samma funktionalitet på mobil, iPad och laptop.

Teknisk lösning och implementation av 3C.3 planeras och godkänns separat.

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
