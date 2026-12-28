# NYC Business 3D – First Person New York 🗽

Et 3D-førstepersons forretningssimulator-spil, hvor du starter bag en lille lemonadebod på et fortov i New York med **$25** og arbejder dig op til at eje hele byens forretningsliv – inkl. en bank på Wall Street.

Spillet er en **ny, selvstændig 3D-version** i sin egen mappe (`nyc-business-3d`) og rører ikke de gamle 2D-spil (`new-york-drommen` og `nyc-business-simulator`).

---

## ▶️ Sådan starter du

1. Åbn filen **`index.html`** i **Google Chrome** eller **Microsoft Edge** (dobbeltklik er nok).
2. Spillet kræver **ingen internetforbindelse** – Three.js ligger lokalt i `vendor/three.min.js`.
3. Klik på **"Start nyt liv i New York"** (eller **"Fortsæt spillet"**, hvis du har gemt tidligere).
4. Klik i spillet for at låse musen, og gå løs!

> Spillet gemmer automatisk i browserens `localStorage` (nøgle: `nyc-biz-3d-v1`). Ældre gemninger bliver automatisk opgraderet (antal medarbejdere pr. rolle bliver til navngivne medarbejdere, og alle virksomheder får et lager).

---

## 🎮 Styring

| Knap | Handling |
|---|---|
| **W A S D** (eller piletaster) | Gå |
| **Mus** | Kig rundt (klik i spillet for at låse musen) |
| **Skift** | Løb |
| **Mellemrum** | Hop |
| **E** | Interager: åbn/luk døre, køb virksomheder ved døren, sælg/bag/arbejd ved den gyldne ring, tal med medarbejdere og kunder |
| **P** eller **Tab** | Åbn/luk telefonen (🏢 Virksomheder · 👥 Personale · 📦 Lager · 📊 Oversigt) |
| **Esc** | Frigør musen (lukker også telefonen) |
| **M** | Lyd til/fra |
| **H** | Vis guide |
| **N** | (Valgfrit, kun kl. 20:00–06:59) Gem spillet og skip natten til kl. 08:00 – kan også klikkes med knappen nederst på skærmen |

---

## 🗺️ Verdenen

- **En levende New York-avenue** med biler, taxaer, lastbiler, bus, fodgængere, lyskryds med signaler, gadelamper, træer, brandhaner, skraldespande, bænke, busstoppested, metroindgang, avisbokse, parkeringsautomater, cykler, containere, reklametavler og en byggekran.
- **Skyline** med tårne inspireret af frihedstårnet, Empire State og Chrysler.
- **Døgnrytme og vejr:** 1 spilleg = 20 min., 1 spiltime = 50 sek. Solopgang, dag, solnedgang og nat med stjerner og tændte lys; klart, overskyet og regn med våde gader og pytter.
- **Lyd:** procedural WebAudio-lyd (byens summen, regn, fodtrin, dørklokke, kasseapparat, horn, byggeklank, subway, fanfarer).
- **12 virksomheder** med facade, skilt, dør der kan åbnes og fuldt udforskbare 3D-interiører:

| Virksomhed | Pris | Åbningstid | Roller | Varer |
|---|---:|---|---:|---:|
| 🍋 Lemonadebod | $0 | 08–20 | 2 | 9 |
| 🚗 Bilvask | $2.500 | 07–21 | 5 | 4 (3 + valgfrit polermiddel) |
| 🍕 Pizzeria | $12.000 | 11–23 | 5 | 14 |
| 🛒 Lille supermarked | $35.000 | 07–22 | 5 | 9 |
| ⛽ Benzinstation | $85.000 | 00–24 | 5 | 9 |
| 🍽️ Restaurant | $180.000 | 11–23 | 7 | 9 |
| 👗 Tøjbutik | $350.000 | 09–21 | 5 | 9 |
| 🏢 Kontorbygning | $750.000 | 07–19 | 5 | 10 |
| 🏗️ Byggevirksomhed | $2.000.000 | 06–18 | 6 | 14 |
| 🏭 Bilfabrik | $8.000.000 | 00–24 | 6 | 22 |
| 💻 Teknologivirksomhed | $30.000.000 | 00–24 | 6 | 15 |
| 🏦 Bank | $100.000.000 | 08–20 | 6 | 12 |

---

## 💼 Økonomi og fremskridt

- Du starter med **$25** og lemonadeboden.
- **🍋 Salgsbonus:** Hvert lemonade, du **selv sælger** bag boden, øger **al din indkomst permanent med +2 %** (lægges sammen: 50 salg = +100 % = 2×). Gælder manuelt salg/arbejde, automatisk omsætning og passiv indtjening i alle virksomheder – ikke løn eller faste udgifter.
- **Før medarbejdersystemet er låst op:** du tjener penge ved at **arbejde selv**:
  - Stå bag lemonadeboden og tryk **E**, når en kunde står ved disken.
  - I dine øvrige virksomheder (undtagen Bilvask) viser en **gylden ring** ved disken/maskinen, hvor du kan arbejde med **E** (én aktion giver 30 spilminutters omsætning × salgsbonus og bruger lidt varer).
  - Ubemandede, åbne virksomheder giver en lille passiv indtjening (15 %), så du aldrig står helt stille.
- **Medarbejdersystemet låses op permanent, når du køber Bilvask (virksomhed nr. 2) for $2.500.**
- **Telefonen (P) → 🏢 Virksomheder:** køb nye forretninger (eller gå hen til døren og tryk E). Du kan kun købe, hvis du har råd.
- **Timeafregning:** Hver hele time kommer en toast med omsætning, vareforbrug og netto. Pengene føres løbende på kontoen.
- **14 milepæle** guider dig fra første lemonadesalg til at eje alle 12 virksomheder. Når alle 12 er dine, vises sejrsskærmen.
- **Offline-fremgang:** Er du væk, kører byen videre i op til **72 spiltimer** (inkl. vareforbrug, løn, auto-genbestilling og leverancer).
- **🌙 Valgfri "Gem & skip natten":** Når klokken bliver 20:00 og butikkerne lukker (frem til kl. 07:00), dukker en knap op nederst på skærmen: **"🌙 Gem spillet & skip natten"** (genvej **N**). Det er helt frivilligt – du kan også bare lade natten gå eller gøre noget andet. Trykker du på den, gemmer spillet øjeblikkeligt og regner natten igennem til næste morgen kl. 08:00 (løn, vareforbrug, faste udgifter, auto-indkøb og leverancer), hvorefter du vågner til en ny dag med åbne butikker og en toast med nattens nettoresultat. Knappen forsvinder om dagen og efter et skip.
- **Nyt spil / slet gemning** kan gøres fra startskærmen.

---

## 👥 Medarbejdere og administration

### Roller pr. virksomhed (følger designdokumentet)

- **Lemonadebod:** Salgsmedarbejder, Produktionsmedarbejder
- **Bilvask:** Bilvasker, Medarbejder til indvendig rengøring, Kassemedarbejder, Vedligeholdelsesmedarbejder, Bilvaskechef
- **Pizzeria:** Pizzakok, Kassemedarbejder, Køkkenmedhjælper, Leveringsmedarbejder, Pizzeria-chef
- **Lille supermarked:** Kassemedarbejder, Vareopfylder, Lagermedarbejder, Rengøringspersonale, Butikschef
- **Benzinstation:** Kassemedarbejder, Butiksmedarbejder, Vedligeholdelsesmedarbejder, Rengøringspersonale, Benzinstationschef
- **Restaurant:** Tjener, Kok, Køkkenchef, Opvasker, Kassemedarbejder, Rengøringspersonale, Restaurantchef
- **Tøjbutik:** Salgsmedarbejder, Kassemedarbejder, Lagermedarbejder, Rengøringspersonale, Butikschef
- **Kontorbygning:** Receptionist, Sikkerhedsvagt, Rengøringspersonale, Vedligeholdelsesmedarbejder, Bygningschef
- **Byggevirksomhed:** Bygningsarbejder, Ingeniør, Arkitekt, Lastbilchauffør, Byggeleder, Kontormedarbejder
- **Bilfabrik:** Fabriksarbejder, Samlebåndsarbejder, Mekaniker, Kvalitetskontrollør, Lagermedarbejder, Fabrikschef
- **Teknologivirksomhed:** Softwareudvikler, IT-tekniker, Designer, Kontormedarbejder, Projektleder, Virksomhedschef
- **Bank:** Bankrådgiver, Kundeservicemedarbejder, Finansiel rådgiver, Sikkerhedsvagt, Rengøringspersonale, Bankchef

### Administrationsmenuen (Telefonen → 👥 Personale)

Vælg virksomhed via knapperne øverst. Her kan du:

- **Ansætte** nye medarbejdere pr. rolle med **+** (op til 2× behovet pr. rolle) og **fyre** med **−** eller **👋 Fyr**.
- Se alle **navngivne medarbejdere** med rolle, niveau (Ny / Erfaren / Leder), status (På arbejde / På vagt (lukket) / Fri), **løn pr. time**, **produktivitet i %** og **erfaring i arbejdsminutter**.
- **Tildele opgaver:** Vælg hvilken arbejdsstation/opgave medarbejderen skal udføre (fx Kasse, Køkken, Servering, Rengøring, Lager, Vedligehold, Sikkerhed, Ledelse …). Medarbejderen skifter fysisk station og animation i 3D, når virksomheden er åben.
- **Ændre arbejdstider:** Hele åbningstiden, Tidlig vagt (første halvdel af åbningstiden) eller Sen vagt (anden halvdel). Løn og bemanding følger vagten time for time.
- **Forfremme:** Efter 120 arbejdsminutter kan en medarbejder forfremmes til **Erfaren** (+12 % løn, +6 procentpoint produktivitet), og efter 360 minutter til **Leder** (+25 % løn, +12 procentpoint – dog højst én Leder pr. rolle). Lederroller (chefer) starter som Leder.
- Se virksomhedens **bemandingsprocent**, **lønudgift lige nu** og **forventet netto pr. time** samt et smugkig på lagerstatus.

### Sådan påvirker medarbejderne driften

- **Bemanding (kapacitet):** Hver rolle har en vægt og et behov (1–2). Kapaciteten er summen af rollens vægt × min(effektive medarbejdere / behov, 2). En medarbejders effektive bidrag er dens produktivitet (0,86–1,06 + bonus for Erfaren/Leder). Ved fuld grundbemanding ≈ 100 %, med ekstra folk op til 200 %. Kun medarbejdere **på vagt** tæller med.
- **Løn:** Trækkes automatisk som udgift pr. åben time – kun for medarbejdere på vagt. Flere eller bedre medarbejdere øger omsætningen, men også lønudgiften.
- **Erfaring** optjenes, mens medarbejderen er på vagt og virksomheden har åbent.

### 3D-medarbejderne

- Møder fysisk ind i virksomheden, når den er ejet, medarbejdersystemet låst op, den har åbent, og medarbejderen er på vagt.
- Bærer **rolleuniform** (chefhat, kasket, visir, hjelm, svejsemaske, forklæde, vest, accentfarve).
- Går rundt på arbejdspladsen og udfører realistiske animationer efter opgaven: kasse/disk, servering med bakke, madlavning, ovn, opvask, rengøring med moppe, bære kasser, tunge løft, svejsning med værktøj, sprøjtemaling, skrive på computer, holde opsyn, lede/patruljere m.m.
- Holder **pauser** og går til personalerummet/pauseområdet.
- **Kunderne** kommer ind i ejede, åbne virksomheder, går mellem butikkens/restaurantens offentlige områder og stiller sig ved disken. Kunderne vælger aldrig personalerum, lager eller chefkontor (personalzoner) – hver bygning har en markeret personalzone, og kundernes ruter filtreres efter den.
- Ved lemonadeboden betjener en Salgsmedarbejder køen automatisk, mens en Produktionsmedarbejder laver lemonade bag boden.

---

## 🚗 Bilvask – drive-in, port og betaling pr. bil

Bilvasken er bygget om, så den ikke længere giver penge ved at trykke på en knap:

- **Port i facaden:** Bilvasken har fået en rigtig **drive-in-port** med et rullende gitter (og en bagudkørsel med gitter bagerst i hallen). Den gamle indgangsdør er flyttet til venstre side, så man kan gå ind i receptionen som normalt.
- **Bilerne kommer af sig selv:** I åbningstiden (07–21) kører en bil hen til porten, porten åbner, bilen kører ind i vaskehallen, bliver vasket (børsterne kører, vandstråler og skum sprøjter), og bagporten åbner, så bilen kører ud bagom. Porten lukker bag bilen igen.
- **$120 pr. bil:** Når bilen er færdigvasket og kører ud, føres **$120** ind på kontoen automatisk (med mindre salgsbonus fra lemonaderne). Der er **ingen gylden ring / intet E-knap** i bilvasken.
- **Kun tre faste varer:** Lageret i Bilvask har kun **Bilshampoo, Vand og Glasrens** – alle til **$10 pr. enhed**. Forbrug pr. bil: **1 Bilshampoo, 2 Vand og 1 Glasrens** (= $40). Er en af de tre udsolgt, holder bilvasken pause og tager ikke imod flere biler, indtil du bestiller mere.
- **Valgfrit polermiddel (+20 %):** Du kan desuden købe **Polermiddel** ($15 pr. enhed). Det er helt frivilligt – men har du polermiddel på lager, bruges 1 stk. pr. bil, og bilen giver **+20 % = $144** i stedet for $120 (dvs. +$24 pr. bil). Polermiddel har **auto-genbestilling slået fra fra start**, så du selv vælger, om du vil købe det (du kan altid slå auto til/fra under 📦 Lager).
- **Medarbejdere:** Flere **Bilvaskere på vagt** gør hver bil færdig hurtigere (kortere vasketid), og mere personale på vagt øger antallet af biler i timen (op til 1,5×). Uden personale kommer der færre biler (ca. 35 % fart). Løn og faste udgifter trækkes som normalt.
- **Økonomi:** Lageret starter med 20 Bilshampoo, 40 Vand og 20 Glasrens samt 0 Polermiddel (kapacitet 150 enheder, kan opgraderes). Bilvasken har faste udgifter på $30/time. Ved offline-beregning og "skip nat" simuleres det forventede antal biler (inkl. forbrug og polermiddel-bonus), så bilvasken også tjener penge, mens du er væk.
- **Se det i 3D:** Gå hen til Bilvask (nordside, lige over for lemonadeboden) og vent på en bil – eller kig ind i hallen gennem vinduet. Den faste blå udstillingsbil står i venstre bås; højre bås er den levende vaskebås.

## 📦 Lager & indkøb (Telefonen → 📦 Lager)

Hver virksomhed har sit eget lager med de varer fra designdokumentet, der hører til virksomheden (4–22 varetyper pr. virksomhed – se `data3d.js`). Bortset fra Bilvask (se ovenfor) har hver virksomhed 9–22 varer med forbrug pr. aktiv time.

### Sådan bruger du menuen

- Vælg virksomhed via knapperne øverst (røde/gule tal viser antal varer, der mangler eller er lave).
- **Oversigt:** Lagerkapacitet (brugt / maks. + antal enheder på vej), **Lagerudgifter** (samlet købt ind), **Vareforbrug** (samlet brugt/solgt), leveringsgrad, lagerstatus, opgraderingsknap og auto-genbestilling for alle varer.
- **Varer:** Hver vare viser en farvekodet status (🟢 God beholdning, 🟡 Lavt lager, 🔴 Næsten tom, ⚪ Ikke på lager), en beholdningsbar, antal tilbage (plus "på vej"), indkøbspris pr. enhed, forbrug pr. aktiv time, genbestillingsgrænse og en ⭐-mærkning for **nødvendige varer**.
- **Bestil:** Vælg **10, 25, 50, 100** eller skriv et **selvvalgt antal** og tryk Bestil. Knapper deaktiveres, hvis der ikke er plads på lageret eller penge nok.
- **Aktive bestillinger:** Viser vare, antal, pris, forventet leveringstidspunkt (kl.) og status (på vej / lastbil ankommet / aflæsses).
- **Tidligere bestillinger & leverancer:** Historik med antal, pris, bestillingstidspunkt, leveringstidspunkt og om den var auto.
- **Auto-genbestilling:** Kan slås til/fra **pr. vare** (eller samlet). Når en vare med auto når sin genbestillingsgrænse, bestilles automatisk (typisk 25–100 stk., hvis der er plads og penge), og varen leveres efter samme tid som manuelle ordrer.
- **Lageropgraderinger:** Opgrader lageret op til 4 niveauer – hvert niveau giver **+25 % lagerkapacitet** og koster mere for hvert niveau (prisen afhænger af virksomheden).

### Forbrug og udsolgte varer

- Varer bruges automatisk, mens virksomheden er åben og producerer: forbrug = varens forbrugsrate × efterspørgsel × kapacitet (eller 0,15 ved passiv drift uden personale). Manuelt arbejde bruger også en lille mængde varer.
- **Nødvendige varer (⭐):** Hvis en eller flere er udsolgt, falder virksomhedens produktion/omsætning forholdsmæssigt (leveringsgrad = andel af nødvendige varer på lager). Er alle nødvendige varer udsolgt, **stopper driften helt**, og manuelt arbejde afvises med en besked om at bestille mere.
- Advarsler (toast + HUD-pille + farver i menuen) kommer, når en vare bliver lav, næsten tom eller udsolgt.

### Fysiske leverancer i 3D

- Når du bestiller, kører en **leveringslastbil** efter ca. 45 spilminutter hen til virksomhedens side af gaden og stopper ved kantstenen ved **LAGER-området**.
- På fortovet sættes kasser/paller/kasser alt efter virksomhedstype af. En **aflæsser** (i hjelm og arbejdstøj) bærer dem én for én fra lastbilen hen til lagerområdet, hvor de forsvinder ind på lageret – og lagerbeholdningen opdateres.
- Ved hver bygning (undtagen lemonadeboden, hvis lager er bodens egen hylde/køleboks) står et synligt **LAGER-område** med skilte og stakke af kasser/paller. Antallet af synlige stabler følger hvor fyldt lageret er – du kan gå forbi i første person og se lageret vokse og skrumpe.
- Leverancer til lemonadeboden kommer også med lastbil til fortovet ved boden.
- Er du offline, gennemføres leverancer og auto-bestillinger automatisk i beregningen.

### Lagerets økonomi (ingen dobbelttælling)

- **Lagerkøb** (og lageropgraderinger) trækker penge fra kontoen med det samme og registreres som **beholdning / lagerudgift** – **ikke** som driftsudgift i timeafregningen.
- Når varerne **bruges eller sælges**, registreres deres indkøbspris som **vareforbrug** (COGS) og indgår i virksomhedens udgifter og nettooverskud.
- Timeafregningen viser: Omsætning · Vareforbrug · Netto. Telefonens Oversigt viser samlede **Lagerudgifter** og samlet **Vareforbrug**.
- Den gamle procentbaserede variable udgift er erstattet af det faktiske vareforbrug; de faste udgifter er afstemt, så de samlede udgifter ved grundbemanding og gennemsnitlig efterspørgsel svarer til den oprindelige balance.

---

## 🚪 Personalerum og områder kun for medarbejdere

- Hver bygning har personalefaciliteter: **pauseområde/personalerum** (markeret med STAFF ONLY-skilte), **omklædningsskabe/lockers**, **lagerområde** (LAGER), **chefkontor/ledelsesområde** og personaletoiletter hvor det passer i indretningen.
- Hver bygning har en defineret **personalzone** (området omkring pausepladsen). Kunderne vælger aldrig destinationer i personalzonen, og deres kundepunkter filtreres, så de ikke kan gå ind i personalerummet. Medarbejderne bruger området til pauser og ophold.
- Bemærk: Personalerummene er markeret med zoner, skilte og indretning – ikke aflåste døre (åbne rumløsninger), så spilleren kan frit gå rundt overalt i sin egen virksomhed.

---

## 🎨 Grafik og teknik

- **Three.js r160** (UMD, lokal fil) – WebGL, ACES-tone mapping, bløde skygger, tåge, dynamisk himmel (shader-dome), sol/måne, stjerner, skyer.
- Al grafik bygges **proceduralt** i kode (canvas-teksturer og figurer af bokse, cylindre og kugler) – ingen billedfiler.
- **Ydeevne:** Automatisk lavere renderingsopløsning, hvis FPS falder under ca. 25. Interiører og lys er kun aktive i nærheden.
- **Kollision:** Vægge, facader, døre (lukkede), møbler, maskiner, gadelamper, biler, træer, lagerreoler m.m. har kollisionsbokse.
- **Gemning:** Automatisk hvert 5. sekund, ved skjulte faner og når du lukker fanen.

---

## 📁 Filer

| Fil | Indhold |
|---|---|
| `index.html` | UI-skal: loading, startskærm, HUD, telefon (4 apps), modaler, script-rækkefølge |
| `style.css` | Al styling (HUD, telefon, medarbejderkort, lagerkort, animationer) |
| `vendor/three.min.js` | Three.js r160 (lokalt, offline) |
| `data3d.js` | Virksomheder, priser, roller, uniformer, **varer/priser/forbrug**, økonomi, åbningstider, milepæle (`window.DATA3D`) |
| `engine3d.js` | Teksturgeneratorer, materialecache, geometrihjælpere, møbel/prop-byggere, køretøjer, personer og positur-animationer |
| `interiors3d.js` | Bygningsskaller, alle 11 interiører + arbejdspladser/rollepladser, lemonadeboden |
| `world3d.js` | Gader, himmel/vejr, skyline, baggrundsbygninger, gadeinventar, trafik, fodgængere, lys, interiør-NPC-runtime (medarbejdere/kunder), **LAGER-områder, leveringslastbiler og aflæsning**, samtale- og interaktionsopslag |
| `game3d.js` | Spiltilstand, gemning/migration/offline, førstepersons-controller, økonomi, **medarbejder-roster og -administration, lager/indkøb/auto-genbestilling, leveringslogik**, telefon-UI, milepæle, lyd, HUD, main loop |

### Åbningsrækkefølge
`vendor/three.min.js` → `data3d.js` → `engine3d.js` → `interiors3d.js` → `world3d.js` → `game3d.js` (klassiske scripts, så det virker via `file://`).

---

## 🔧 Sådan kan du selv ændre spillet

- **Roller:** I `data3d.js` er hver rolle `R(id, navn, behov, løn, vægt, opgave, U(trøje, bukser, hat, accent, arbejdsstil, pauseAnimation, gangAnimation), erLeder)`. Arbejdsstil (`ws`): `counter, cook, oven, sink, clean, carry, serve, type, patrol, guard, manage, lift, spark, spray`. Ved `patrol` kan `pause` (fx `spray`, `spark`, `lift`, `type`, `cook`) og `walk` (fx `carry`) angives.
- **Varer:** Hver virksomhed har `items: [I(navn, indkøbspris, forbrug pr. aktiv time, kritisk?)]` og `upgradeCost`. Startbeholdning (12 × forbrug, min. 10), genbestillingsgrænse (40 %), rød grænse (15 %) og lagerkapacitet (startbeholdning × 1,45) beregnes automatisk. `fixed` afstemmes automatisk, så totaludgifterne ved grundbemanding bevarer balancen.
- **Konstanter:** `SECONDS_PER_GAME_HOUR` (50), `START_MINUTES` (480), `START_BANK` (25), `OFFLINE_CAP_HOURS` (72), `EMPLOYEE_UNLOCK_BIZ` (`'carwash'`), `STOCK_DELIVERY_MINUTES` (45), `STOCK_UPGRADE_MAX` (4), `MANUAL_DIVISOR` (2.0), `PASSIVE_MANUAL_FACTOR` (0.15) i toppen af `data3d.js`.
- **Løn-/forfremmelsesregler:** `LEVEL_MULT`, `LEVEL_EFFORT`, og XP-grænser (120/360 min) i `game3d.js`.
- **Replikker:** `TALK`, `CUST_LINES`, `LEMON_LINES` i `world3d.js`.

---

## ⚠️ Ærlige begrænsninger

- **Byen er én detaljeret blok** (avenue + krydsgade + baggrundskarréer og skyline), ikke hele Manhattan.
- **Interiørerne er ét plan** med højt til loftet; elevatorer/trapper er dekoration.
- **Interiør og lager er procedural lavpoly-grafik:** Varer vises ikke 1:1 som enkelte hyldeprodukter; i stedet viser hvert LAGER-område en stak kasser/paller, hvis antal følger den samlede lagerbeholdning, og leverancer vises som kasser/paller, der bæres ind. Lemonadebodens lager vises via bodens hylde/køleboks og UI.
- **Lagerforbrug er kontinuerligt** (pr. aktiv time) og ikke knyttet til enkelte kunde-NPC'er; manuelt arbejde bruger derfor også en lille vareportion.
- **Medarbejderne** følger enkle ruter/stationer og skifter opgave/station visuelt, når du ændrer deres opgave; de har ikke avanceret pathfinding (kan gå gennem hinanden og gennem åbne områder, men ikke gennem vægge i deres faste punkter). Pauser og erfaring optjenes løbende.
- **Vagtplaner** er tre presets (hele åbningstiden, tidlig, sen) – ikke frie minuttal.
- **Personalerum** er markerede zoner/områder med skilte og indretning; kunder vælger dem aldrig, men der er ikke fysiske låste døre omkring dem.
- **Ingen touch-styring** – kræver mus og tastatur.
- **Test:** Al spillogik er automatisk gennemtestet i headless Chrome (software-WebGL), og udseendet er verificeret via skærmbilleder; den faktiske billedhastighed på din computer er ikke målt her.

God fornøjelse med at bygge dit New York-imperium! 🗽🍋
