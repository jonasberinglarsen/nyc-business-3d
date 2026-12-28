# NYC Business 3D 🏙️

Et **3D first-person open-world forretningssimulator-spil** i New York – bygget helt fra bunden med Three.js (lokalt, ingen internetforbindelse nødvendig).

Du starter med **$25** og en lille **lemonadebod** på fortovet. Gå rundt i byen, gå ind i dine bygninger, sælg lemonade, køb Bilvask, Pizzeria, Restaurant, Bank … og bliv ejer af hele New Yorks forretningsliv.

> **Spil:** Dobbeltklik på **`index.html`** (virker i Chrome og Edge – også helt offline).
> **Online:** https://jonasberinglarsen.github.io/nyc-business-3d/
> **Kode:** https://github.com/jonasberinglarsen/nyc-business-3d

---

## 🎮 Styring

| Knap | Handling |
|---|---|
| **W A S D** | Gå |
| **Mus** | Kig rundt (klik i spillet for at låse musen igen) |
| **Skift** | Løb |
| **Mellemrum** | Hop |
| **E** | Interager: åbn/luk døre, køb virksomheder ved døren, sælg et færdigt lemonadeglas til kunden, arbejd ved den gyldne ring i de andre virksomheder, tal med medarbejdere og kunder |
| **Venstre museklik** | Alt det fysiske bag lemonadeboden: tag/sæt kasse, åbn kasse, tag vare, læg i blenderen, blend, hæld op i glas |
| **Højre museklik** | På en kasse på lagerhylden: åbn/luk kassen direkte på hylden, så du kan tage varer ud med venstre klik |
| **P** eller **Tab** | Åbn/luk telefonen (📱 Virksomheder · 👥 Personale · 📦 Lager · 📊 Oversigt) |
| **N** | Valgfri "Gem spillet & skip natten" (kun vist om aftenen/natten) |
| **M** | Lyd til/fra |
| **H** | Hjælp / guide |
| **Esc** | Luk telefon/modal eller frigør musen |

Spillet gemmer automatisk i browserens `localStorage` (nøgle `nyc-biz-3d-v1`) – hvert 5. sekund, når fanen skjules, og når du lukker den.

---

## 🏢 Virksomheder

| Virksomhed | Pris | Åbningstid | Faste pladser |
|---|---|---|---|
| 🍋 Lemonadebod | Start | 08:00–20:00 | 3 |
| 🚗 Bilvask | $2.500 | 07:00–21:00 | 7 |
| 🍕 Pizzeria | $12.000 | 11:00–23:00 | 7 |
| 🛒 Lille supermarked | $35.000 | 07:00–22:00 | 7 |
| ⛽ Benzinstation | $85.000 | Døgnåben | 5 |
| 🍽️ Restaurant | $180.000 | 11:00–23:00 | 9 |
| 👗 Tøjbutik | $350.000 | 09:00–21:00 | 6 |
| 🏢 Kontorbygning | $750.000 | 07:00–19:00 | 5 |
| 🏗️ Byggevirksomhed | $2.000.000 | 06:00–18:00 | 9 |
| 🏭 Bilfabrik | $8.000.000 | Døgnåben | 11 |
| 💻 Teknologivirksomhed | $30.000.000 | Døgnåben | 9 |
| 🏦 Bank | $100.000.000 | 08:00–20:00 | 8 |

- **Køb:** via telefonen (📱 Virksomheder) eller gå hen til bygningen og tryk **E** ved døren.
- **Medarbejdersystemet låses op, når du har fået $1.000** (din konto runder $1.000, eller du har tjent $1.000 i alt) – derefter kan du ansætte medarbejdere i alle virksomheder via telefonen (👥 Personale). Køb af Bilvask låser det også op.
- Byen har en levende avenue med biler, taxaer, lastbiler, bus, fodgængere, lyskryds, gadelamper, træer, skyline, dag/nat og vejr (klart / overskyet / regn).
- Alle 12 virksomheder har **interiør, du kan gå rundt i**, med møbler, maskiner, kunder og medarbejdere.
- **Lyd** er procedural WebAudio (byens summen, regn, fodtrin, dørklokke, kasseapparat, horn, subway, fanfarer).

### 💰 Sådan tjener du penge

- **Manuelt arbejde i de andre virksomheder:** Gå hen til den gyldne ring og tryk **E**. Én aktion giver ca. 30 spilminutters omsætning (× din salgsbonus).
- **🍋 Lemonadeboden – lav din egen lemonade:** Her sælger du ikke længere bare med ét tryk. Hylden bag boden er dit lager af kasser; du tager selv kasser og varer med **venstre museklik**, blender lemonade og hælder op i glas – og sælger først glasset med **E**, når en kunde står ved disken (se afsnittet nedenfor). Salget giver den normale manuelle pris + bonus fra de bonusvarer, du kom i blenderen.

---

## 🍋 Lemonadeboden – fysisk lager, blender og glas

**Hylden bag boden ER dit lager.** Her står dine varer som rigtige 3D-kasser, og antallet af kasser følger lagerbeholdningen:

| Vare | Stk. pr. kasse |
|---|---|
| 🍋 Citroner | **10** |
| 💧 Vand | **6** |
| 🥤 Glas (plastikkopper) | **8** |
| ⭐ Bonusvarer (Mynte, Jordbær, Lime, Honning, Ingefær, Appelsin) | **8** (kun synlige på hylden, når du har dem) |

- Har du fx 25 citroner, står der 2 fulde kasser + 1 kasse med 5 på hylden. Hylden har 24 pladser (3 niveauer × 8).
- **Leveringsfyren:** Når du bestiller varer til lemonadeboden i telefonen (📦 Lager → Bestil), kører lastbilen til fortovet ud for boden. Leveringsmedarbejderen løfter kasserne, går bag om boden hen til lagerhylden og **sætter kasserne op på hylden én ad gangen** – lagerbeholdningen stiger, i takt med at kasserne lander på hylden. Derefter går han tilbage til bilen, som kører.
- **Venstre museklik** bruges til alt det fysiske (prompten i midten af skærmen viser hele tiden, hvad et klik gør, med 🖱️):
  1. **Tag en kasse** fra hylden → den ligger i hænderne. **Klik igen** for at sætte den ned på disken (3 faste pladser), på fortovet – eller tilbage på hylden (så lægges indholdet tilbage på lageret).
  2. **Åbn kassen** → **tag en vare** (citron, vandflaske, glas eller bonusvare). Kassen bliver mere og mere tom og forsvinder, når den er tom.
  - 💡 **Højre klik på en kasse på hylden** åbner den **direkte på hylden**, uden at du skal flytte den: så tager du bare en vare ud ad gangen med **venstre klik**, mens kassen står på hylden (den delvist fyldte kasse af den type åbner sig). Højre klik igen lukker den. Praktisk når du bare skal bruge en citron eller et glas.
  3. **Glas på bakken:** Tag et glas fra en glaskasse og sæt det på **glasbakken** ved blenderen. Bakken har 8 pladser (2 rækker × 4), men **4 er låst op fra start** – resten kan købes (se nedenfor). Klik på et tomt glas for at tage det op igen.
  4. **Blenderen:** Læg **1 citron + 1 vand** i blenderen – og gerne **bonusvarer** oveni (højst 1 af hver; hver bonusvare giver en farve til lemonaden og lægger sit bonusbeløb til **hvert** af omgangens glas).
  5. **Blend:** Klik på blenderen → kniven kører, kanden ryster i ca. 2 sek., og væsken skifter til lemonade (gul, tonet af bonusvarerne). **Én omgang giver 4 portioner = 4 glas.**
  6. **Hæld op i glas:** Klik på blenderen → kanden vipper og hælder lemonade ned i det næste tomme glas på bakken. Gentag til kanden er tom (4 glas pr. omgang; knappen viser hvor mange portioner, der er tilbage).
  7. **Sælg med E:** Når et glas er fyldt, og en kunde står ved disken, sælger du glasset med **E**: du får den manuelle lemonadepris + bonus fra de bonusvarer, der blev blendet i kanden, og salget tæller som altid med til din **+2 % salgsbonus**. Uden færdige glas kan du ikke sælge.
- **🛒 Udstyr til boden (Telefonen → 📦 Lager → 🏗️ Lageropgraderinger, når Lemonadebod er valgt):**
  - 🥤 **Flere glaspladser:** **$50 pr. plads** – fra 4 op til 8 pladser på glasbakken.
  - 🧃 **Ekstra blender:** **$500** – spawner på disken lige til højre for den første blender. Du kan nu blende to omgange på samme tid (fx med hver sin smag) og hælde op fra hver blender; begge blendere har hver deres indhold, portioner og nedtælling.
- **Råvarer:** Når du blander, trækkes 1 citron + 1 vand (+ bonusser) fra lageret (én gang pr. omgang på 4 glas); når et glas sælges, forsvinder glasset. Alt andet (kasser, varer i hænderne, blenderne og glassene) tæller stadig som dit lager i telefonen.
- **Gemning:** Kasser, blender-indhold, glas og købte udvidelser (glaspladser/ekstra blender) gemmes i din gemning. En kasse/genstand, du holder på, når spillet gemmes, lægges tilbage på lageret næste gang; et blend, der blev afbrudt, er klar til at hælde op.
- **⚡ Specialminut (hvert 10. minut):** Det første kommer 1½ minut efter start; derefter hvert 10. minut (rigtig tid) kommer et **specialminut på 1 minut**, hvor én kombination af to bonusvarer giver **2× pris pr. glas**:
  - **Kombinationen afsløres 30 sekunder før:** et lille banner i toppen af skærmen + toast + lyd afslører hvilke to bonusvarer, der kommer til at gælde, så du kan skaffe dem og stille glassene klar (de to varer får også ⚡ SPECIAL-mærket i telefonen).
  - **Det starter ikke om natten eller tæt på lukketid:** hele specialminuttet (72 spilminutter) + 10 spilminutters buffer skal ligge inden for lemonadebodens åbningstid (08–20). Ellers udskydes specialminuttet automatisk til det næste tidspunkt, hvor hele minuttet kan ligge inden for åbningstiden (fx næste morgen kl. 08:00), og nedtællingen følger det nye tidspunkt.
  - Når minuttet starter, vises kombinationen med et **stort banner** midt på skærmen (fx 🍋 Lime + 🫚 Ingefær) + toast og lyd. Efter 4 sekunder bliver banneret **lille og bliver i toppen af skærmen**, indtil minuttet er slut.
  - I det minut giver glas, der indeholder **begge specialvarer** (sammen med 1 citron + 1 vand – gerne flere bonusvarer), **2× prisen** (hele beløbet: grundpris + bonus; fx +$19,60 → +$39,20). Andre glas giver normal pris.
  - Kombinationen skifter hver gang (15 mulige par af de 6 bonusvarer). Uden for specialminuttet er der normal pris.
  - **HUD-pillen** viser nedtælling: `⚡ Specialminut om 07:12` → 30 sek. før `⚡ Om 0:27: 🍋 Lime + 🫚 Ingefær · 2× pris` → under minuttet `⚡ 2× pris nu · 0:42` (pulserer). **Telefonen** (📦 Lager → Lemonadebod) viser status + kombination, og de to specialvarer får et **⚡ SPECIAL 2×**-mærke i bonus-sektionen. **Blender-prompten** viser `Blend lemonade · ⚡ SPECIAL 2× pris`, når kanden indeholder den aktive kombination.
- **Ansatte i boden arbejder fysisk (Telefonen → 👥 Personale):**
  - **Salgsmedarbejderen** (plads 1, $500) stiller sig ved disken og sælger de **færdige glas** fra bakken til kunderne, efterhånden som de kommer – samme pris, som når du selv sælger med **E** (inkl. bonus fra bonusvarer og ⚡ 2× i specialminuttet). Pengene føres ind med det samme, og der popper “+$… · solgt af sælger” op. I **⚡ specialminuttet** sælger han specialglassene (dem med begge specialbonusvarer) **først**, så de ikke går glip af 2×-prisen. Uden færdige glas venter kunden (i op til ca. 34 sek.). Din permanente **+2 %-salgsbonus** gives kun for dine **egne** salg.
  - **Produktionsmedarbejderen** (plads 2, $1.000) passer blenderne: sætter tomme glas klar på bakken (hvis der er ledige pladser og glas på lager), lægger **1 citron + 1 vand** i en ledig blender, blender og hælder de 4 portioner op i glassene. I **⚡ specialminuttet** lægger han automatisk specialkombinationens **to bonusvarer** i blenderen også (hvis de er på lager), så alle 4 glas giver **2× pris** – mangler en af bonusvarerne, blander han alligevel og siger til med en toast, så du kan bestille mere til næste specialminut. Du kan stadig blande din egen lemonade (fx med bonusvarer) i den anden blender imens.
  - **Lemonadeboden har ingen abstrakt timeindtjening mere:** der kommer kun penge ind, når et glas faktisk bliver solgt, og råvarerne bruges kun, når der faktisk blandes (1 citron + 1 vand + 1 glas pr. solgt glas). Mangler medarbejderne citroner, vand eller glas, siger de til med en toast, så du kan bestille mere i telefonen.
- **🍋 Salgsbonus:** Hvert lemonade, du **selv sælger**, øger **al din indkomst permanent med +2 %** (lægges sammen: 50 salg = +100 % = 2×). Gælder salg, automatisk omsætning, bonusvarer og manuelt arbejde.
- **Ansatte:** I de øvrige virksomheder (Bilvask, Pizzeria, Bank …) producerer ansatte automatisk i åbningstiden (kapacitet efter bemanding), og uden ansatte er der en lille passiv drift (15 %). **Lemonadeboden er undtaget:** der kommer kun penge ind fra glas, som faktisk bliver lavet og solgt – af dig eller af dine ansatte i boden.
- **Tid:** 1 spildag = 20 min, 1 spiltime = 50 sek. Ved hver timeafregning føres omsætning − vareforbrug − faste udgifter på kontoen.
- **Offline-fremgang:** Er du væk, kører byen videre i op til **72 spiltimer** (inkl. vareforbrug, faste udgifter, løn ved midnat og leverancer).
- **🌙 Valgfri "Gem spillet & skip natten":** Fra kl. 20:00 til 06:59 vises en knap nederst på skærmen (genvej **N**). Den gemmer spillet og regner natten igennem til næste morgen kl. 08:00 – inkl. lønudbetaling ved midnat.

---

## 👥 Medarbejdere (Telefonen → 👥 Personale)

Hver virksomhed har en **fast, nummereret række pladser**:

- **Plads nr. 1 koster $500**, plads nr. 2 **$1.000**, nr. 3 **$1.500**, nr. 4 **$2.000** osv. (ingen Rengøringsmedarbejder – pladserne er virksomhedens egne roller).
- Rækkefølgen og prisen for at ansætte følger rollerne i `data3d.js`. **Bilvask** har f.eks.: 1.–2. Bilvasker ($500/$1.000), 3. Medarbejder til indvendig rengøring ($1.500), 4. Kassemedarbejder ($2.000), 5. Mekaniker ($2.500), 6. Bilvaskechef ($3.000). **Lemonadebod:** 1. Salgsmedarbejder ($500), 2. Produktionsmedarbejder ($1.000).
- Der er kun to knapper pr. plads: **Ansæt** (fast pris) og **Fyr** (gratis – pladsen kan genansættes til samme pris).
- **Fastarbejde:** Ingen opgaver, vagter eller forfremmelser – alle ansatte arbejder hele åbningstiden.

### 📦 Indkøber (supplier) – $2.000 · betaler selv varerne · ingen gebyr

Under **👥 Personale** (øverst, over virksomhedens egne pladser) kan du ansætte én fælles **Indkøber (supplier)** for **$2.000**:

- **Køber varer for dig – for sine egne penge:** Han holder automatisk øje med lageret i **alle dine virksomheder** og bestiller de **3 faste varer**, når lageret er ved at løbe tør (samme 45 spilminutters leveringstid som når du bestiller selv – i lemonadeboden bærer leveringsfyren kasserne op på hylden). **Bonusvarer køber han ikke** – dem bestiller du stadig selv i 📦 Lager → Supplies.
- **Ingen indkøbsgebyr og ingen timeløn:** Han betaler selv de varer, han bestiller – din konto, din lønreserve og din **+$/time** bliver slet ikke rørt. Du betaler kun de **$2.000** at ansætte ham, og han tager ikke noget af salget, reparationerne eller timeindtægten (hverken live, offline eller når du skipper natten). I telefonen under Personale kan du se, hvor meget han har købt ind for i dag (“Indkøb i dag” – betalt af indkøberen selv).
- **Ingen nag om lageret:** Har du en indkøber, holder han lageret, så de gule/røde “bestil mere”-advarsler og HUD-pillen skifter til “📦 Indkøber holder lageret”.
- **Lemonadeboden:** Fordi salget går hurtigt, fylder han op til lagerkapaciteten (dog højst 21 kasser på hylden, så der er plads til bonusvarer) og bestiller allerede, når der er 80 % tilbage – så Produktions- og Salgsmedarbejderen kan blive ved med at arbejde.
- **Fyr:** Knappen **Fyr** er gratis; han køber derefter ikke længere varer for dig, og du bestiller selv igen. Bestillinger, der allerede er på vej, bliver leveret alligevel. Du kan ansætte ham igen for $2.000.

### 💼 Løn: 2 % af dagens indtjening i alt (ikke pr. ansat)

- **Ingen timeløn.** En virksomhed med mindst én ansat betaler **2 % af sin daglige indtjening i alt** – uanset om der er 1 eller 6 ansatte (al omsætning i dag, inkl. bonusvarer og bilvaskens biler). Har virksomheden ingen ansatte, er lønnen $0.
- Beløbet vises som **"Skyldig løn"** (pr. virksomhed og i alt) og **udbetales automatisk ved midnat** – eller når du bruger "Gem & skip natten".
- **Penge reserveres:** Du kan ikke købe virksomheder, bestille varer, opgradere lageret eller ansætte, hvis kontoen dermed kommer under den skyldige løn. (Fyring koster ingenting.)
- Ved midnat nulstilles dagens indtjening, og en ny dag starter.
- Eksempel: Tjener Bilvask $2.000 på en dag med 4 ansatte, er lønnen 2 % = **$40 i alt** (ikke 4 × $40).

### Sådan påvirker medarbejderne driften

- **Bemanding (kapacitet):** Hver rolle har en vægt og et behov. Kapaciteten er summen af rollens vægt × min(sum af effektivitet / behov, 2). Flere og bedre medarbejdere øger omsætningen.
- **Bilvask:** Flere bilvaskere gør hver bil færdig hurtigere, og mere bemanding giver flere biler i timen. **Mekanikeren** (plads 5, $2.500) står ved værkstedets lift og reparerer biler automatisk for $150 pr. fiks – også i offline-beregningen og når du skipper natten.
- **Lemonadebod:** Salgsmedarbejderen sælger færdige glas fra bakken til kunderne, og Produktionsmedarbejderen blender og hælder nye glas op (se afsnittet om lemonadeboden).
- **3D:** Når virksomheden er ejet, medarbejdersystemet låst op og åbent, kan du møde dine navngivne medarbejdere fysisk i bygningen – de går rundt og arbejder/sidder/rydder op efter deres rolle.

---

## 📦 Lager & indkøb (Telefonen → 📦 Lager)

Under **📦 Lager** er der to underfaner: **📦 Supplies** og **🏗️ Lageropgraderinger**.

### 📦 Supplies – 3 faste varer + 6 bonusvarer

Hver virksomhed har præcis **9 varer**:

- **3 faste varer** (kræves for drift): f.eks. Pizzeria: Pizzadej, Tomatsauce, Mozzarella · Bilvask: Bilshampoo, Vand, Glasrens · Bank: Printerpapir, Computere, Sikkerhedsudstyr.
- **6 bonusvarer (valgfrie)** i deres egen sektion **"⭐ Bonusvarer (valgfrie)"**: f.eks. Pizzeria: Trøffelolie (+$18), Prosciutto (+$20), Burrata (+$14), Chili-honning (+$9), San Marzano-tomater (+$11), Hvidløgsolie (+$7) · Bilvask: Polermiddel (+$24), Bilvoks (+$18), Dækglans (+$12), Rudeafvisende (+$14), Keramisk forsegling (+$30), Luftfriskner (+$8).

**Sådan virker det:**

- **Faste varer** bruges automatisk, mens virksomheden er åben og producerer (forbrug pr. aktiv time × efterspørgsel × kapacitet). Er en fast vare udsolgt, falder produktionen forholdsmæssigt (Bilvasken holder pause, indtil der er varer nok).
- **Bonusvarer sælges automatisk med virksomhedens salg** og giver et **fast bonusbeløb pr. solgt enhed** – pengene føres ind med det samme som ekstra indtjening:
  - I Bilvask sælges bonusvarer **pr. bil** (1 stk. pr. bil, så længe der er nok på lager). Polermiddel (+$24) er den gamle +20 %-bonus.
  - I de øvrige virksomheder sælges de pr. aktiv time (samme forbrugsmodel som de faste varer) og ved manuelt arbejde.
  - Er en bonusvare udsolgt, kører driften videre uden bonus.
- **Kostpris < bonus** for alle bonusvarer, så der er altid fortjeneste pr. solgt enhed.
- **Farver:** 🟢 god beholdning · 🟡 lavt lager · 🔴 næsten tom · ⚪ udsolgt/ikke købt.
- **Bestil:** Skriv antal i det lille felt (standard **1** – feltet bliver markeret, når du klikker i det, så du bare kan skrive et nyt tal) og tryk den store **Bestil**-knap. **Pengene trækkes straks**, og en lastbil leverer efter **45 spilminutter** ved virksomhedens **LAGER**-område (med aflæsser og kasser/paller i 3D).
- **Ingen auto-genbestilling som standard** – du bestiller selv. Vil du slippe for det, kan du ansætte en **Indkøber (supplier)** under 👥 Personale (se afsnittet ovenfor).
- **Advarsler:** Når en **fast vare** krydser en grænse (🟢→🟡, 🟡→🔴 eller →⚪), vises en advarsel i **øverst til højre i 10 sekunder** (gul → rød → rød alarm). Flere advarsler stabler. HUD-pillen viser hele tiden, hvor mange faste varer der mangler eller er lave. (Bonusvarer giver ingen advarsler.)
- **Aktive bestillinger** og **tidligere leverancer** (bag "Vis mere") vises under varene.

### 🏗️ Lageropgraderinger

- Hver virksomhed har **4 lager-niveauer**; hvert niveau giver **+25 % kapacitet** (f.eks. Bilvask 150 → 188 → 225 → 263 → 300).
- Prisen stiger for hvert niveau. Knappen **"Opgrader lager (+25 %)"** viser niveau, kapacitet og pris.
- Lagerkøb og opgraderinger er penge bundet i beholdning (ikke driftsudgift). Først når varerne bruges/sælges, registreres de som **vareforbrug** i timeafregningen.

---

## 🚗 Bilvask – drive-in, port og betaling pr. bil

- **Drive-in-port** i facaden med rullende gitter (og bagudkørsel bagerst i hallen).
- I åbningstiden kører biler selv hen til porten, porten åbner, bilen køres ind, vaskes (børster, sæbe/skum, vand) og kører ud bagom.
- **$120 pr. bil** (× salgsbonus fra lemonader) føres ind, når bilen er færdig – ingen knap at trykke på.
- **Faste varer pr. bil:** 1 Bilshampoo, 2 Vand, 1 Glasrens (alle $10/enhed).
- **Bonusvarer pr. bil:** 1 stk. af hver bonusvare på lager → fast bonus (Polermiddel +$24, Bilvoks +$18, Dækglans +$12, Rudeafvisende +$14, Keramisk forsegling +$30, Luftfriskner +$8).
- Lageret starter med 20 Bilshampoo, 40 Vand, 20 Glasrens og 0 bonusvarer (kapacitet 150).
- Faste udgifter: $30/time. Løn: 2 % af bilvaskens daglige indtjening i alt (når bilvasken har ansatte – ikke pr. ansat).

### 🔧 Reparationsstation / værksted (i venstre side af vaskehallen)

- **Modellen:** En blå **to-søjlet lift** med en klassisk bil med **åben motorhjelm** og synligt motorrum, rødt værktøjsskab, dækstakke, olietønder og plakater – bygget af de samme simple kasser/cylindre som resten af spillet. Bilens farve og nummer skifter for hver bil.
- **Sådan bruger du den:** Gå hen til den **orange ring** foran motoren og tryk **E**. Der står en tilfældig bil på liften med en reparationsopgave på **3 forskellige ting** – der er 8 forskellige serviceopgaver og 15 forskellige delopgaver (olie, luftfilter, tændrør, batteri, generator, lygter, bremseklodser, dæk, støddæmper, køler, varmeapparat, rem, udstødning, kobling og viskerblade).
- Hvert **E**-tryk klarer én opgave (med lyd, grøn bekræftelse og gnister ved motoren). Når alle 3 opgaver er klaret, sænkes liften, bilen er repareret, og du får **$150** (× din salgsbonus). Har du en indkøber, tager han ikke noget af reparationerne – han betaler selv varerne.
- **Ansatte:** En **Mekaniker** (plads 5 i Bilvask, $2.500) klarer selv opgaverne automatisk – ca. én opgave hver 1,6 sek. – mens han står ved liften med sit værktøj. Du kan stadig hjælpe med E ved siden af. Reparationerne tæller med i bilvaskens daglige indtjening (og dermed i løn), og når du er væk / skipper natten, regnes de med i offline-indtjeningen. Med Premium-opgraderingen giver hvert fiks $300 i stedet for $150.
- **Åbningstid:** Værkstedet følger Bilvaskens åbningstid. Kommer der en bil lige før lukketid, står den på liften til næste morgen.

### ✨ Premium-opgradering af Bilvask ($15.000)

- **Låses op, når alle 6 medarbejdere i Bilvask er ansat** (1.–2. Bilvasker, Indvendig rengøring, Kasse, Mekaniker og Bilvaskechef). Købes i telefonen under **📦 Lager → 🏗️ Lageropgraderinger → Bilvask** eller **👥 Personale → Bilvask**.
- **Alt ser mere premium ud:** Vaskehallen får guldstriber langs vægge og loft, pulserende lilla/guld neonbånd i loftet, rød løber ved indgangen og et rødt VIP-tæppe med guldkant i lounge-området, guld-snore (velvet ropes), en lysekrone med krystaller i midten, et lyst **PREMIUM**-skilt over værkstedet og **VIP LOUNGE** på væggen. Udenpå skiftes Bilvaskens skilt til et stort lysende **PREMIUM CAR WASH**-skilt i guld/lilla med marquee-pærer og guldramme, og facaden får guldkanter. Vaskebåsens gantry får også guld og neon.
- **Alle beløb i Bilvask fordobles (×2):**
  - Bilvask: **$120 → $240 pr. bil** (før salgsbonus)
  - Bonusvarer pr. bil: **alle bonusbeløb ×2** (fx Polermiddel +$24 → +$48)
  - Reparationer på værkstedet: **$150 → $300 pr. fiks** (før salgsbonus)
  - Det gælder både live-spil, mekanikerens automatiske reparationer, oversigtens “i snit”, offline-beregningen og “Gem & skip nat”. Vareforbrug og faste udgifter er uændrede.
- Opgraderingen er permanent og gemmes i din gemning. Den vises som **✨ Premium (×2)** på Bilvask-kortet i telefonen, og bonusvarerne i Supplies viser de fordoblede beløb.

---

## 📱 Telefonen (forenklet)

Fire store faner: **🏢 Virksomheder**, **👥 Personale**, **📦 Lager**, **📊 Oversigt**.

- **🏢 Virksomheder:** Enkel liste – køb med ét klik, se åbningstider, status og forventet netto pr. time.
- **👥 Personale:** Øverst står **Indkøber (supplier)** (ansæt/fyr til $2.000 · betaler selv varerne · ingen gebyr · dagens indkøb). Vælg derefter virksomhed (chips), se dagens indtjening og skyldig løn, og brug **Ansæt** / **Fyr** på de nummererede pladser.
- **📦 Lager:** Vælg virksomhed, skift mellem **📦 Supplies** og **🏗️ Lageropgraderinger**. Hver vare har ét stort **Bestil**-felt med antal.
- **📊 Oversigt:** Dit imperium, dagens indtjening, skyldig løn, netto pr. time, ansatte, indkøber (hvis ansat – gratis, betaler selv varerne), vejr og lemonade-bonus. Milepæle og "Styr spillet" ligger bag "Vis mere".

---

## 🎯 Milepæle

14 milepæle fører dig fra første lemonade til Wall Street-legenden (ej alle 12 virksomheder). Den næste milepæl vises nederst til venstre på HUD'en; alle kan ses i telefonen under 📊 Oversigt.

---

## 🗂️ Filer

| Fil | Indhold |
|---|---|
| `index.html` | UI, HUD, telefon, startskærm, modaler |
| `style.css` | Al styling (HUD, telefon, medarbejderkort, lagerkort, animationer) |
| `vendor/three.min.js` | Three.js r160 (lokalt, offline) |
| `data3d.js` | Virksomheder, priser, åbningstider, roller, **faste pladser ($500 × nr.)**, varer (3 faste + 6 bonus), milepæle |
| `engine3d.js` | Procedurale figurer: personer, biler, møbler, maskiner, teksturer |
| `interiors3d.js` | Interiører til alle 12 virksomheder + lemonadeboden, arbejdsstationer, LAGER-områder |
| `world3d.js` | Gader, himmel/vejr, skyline, trafik, fodgængere, interior-NPC-runtime (medarbejdere/kunder), bilvask-FSM, leveringslastbiler |
| `game3d.js` | Spiltilstand, gemning/migration/offline, controller, økonomi, **medarbejdere (faste pladser, 2 % løn, skyldig løn-reservation)**, **lager/indkøb/bonusvarer**, telefon-UI, HUD, lyd, milepæle |

### Teknisk (til nysgerrige)

- **Ingen moduler:** Alle scripts er klassiske `<script src>`-filer, så spillet virker offline ved dobbeltklik på `index.html`.
- **Roller:** I `data3d.js` er hver rolle `R(id, navn, behov, gammel_løn, vægt, opgave, U(tøj…), chef?)`. Der er ingen `Rengøringsmedarbejder` (en evt. `cleaner`-rolle filtreres væk) – pladserne følger virksomhedens egne roller i rækkefølge. `def.roles[i].share = vægt / sum(vægte)`, og `def.slots` er den faste pladsrække: `{ roleId, price: 500 × (nr.) }`.
- **Varer:** `I(navn, indkøbspris, forbrug pr. aktiv time, kritisk?, { bonus, perCarQty, startQty, reorder, red })`. `def.requiredItems` = de 3 kritiske, `def.bonusItems` = de 6 med `bonus > 0`. `def.cogsRef` = vareforbrug for faste varer pr. aktiv time.
- **Konstanter:** `SECONDS_PER_GAME_HOUR` (50), `START_MINUTES` (480), `START_BANK` (25), `OFFLINE_CAP_HOURS` (72), `EMPLOYEE_UNLOCK_BIZ` (`'carwash'`), `STOCK_DELIVERY_MINUTES` (45), `STOCK_UPGRADE_MAX` (4), `SLOT_BASE_PRICE` (500), `EMPLOYEE_PROFIT_SHARE` (0,02).
- **Løn:** `S.todayRevenue[virksomhed]` opsummerer dagens bruttoindtjening. `owedWagesNow() = Σ (0,02 × todayRevenue for virksomheder med mindst én ansat − ellers 0)` (2 % i alt, ikke pr. ansat). `settleDailyWages()` kaldes ved midnat (både i `advanceClock`, `simulateOffline` og `skipNight`) og trækker `min(total, konto)`.
- **Reservation:** `spendBlocked(cost)` blokerer køb, hvis `konto − cost < owedWagesNow()`.
- **RNG:** `mulberry32`-baseret deterministisk generator til verden og vejr.
- **Migration af gamle gemninger:** Gamle medarbejderlister (med `roleId`/`level`/`task`/`shift`) mappes over på de faste pladser efter rolle; gamle lagerbeholdninger med et andet varelayout nulstilles til standard (lager-niveau og evt. gyldige bestillinger bevares).

---

## ⚠️ Kendte begrænsninger / designvalg

- **Byen er én detaljeret blok** (avenue + krydsgade + baggrundskarréer og skyline), ikke hele Manhattan.
- **Interiørerne er ét plan** med højt til loftet; elevatorer/trapper er dekoration.
- **Interiør og lager er procedural lavpoly-grafik:** Varer vises ikke 1:1 som enkelte hyldeprodukter; hvert LAGER-område viser en stak kasser/paller, der vokser med lagerbeholdningen.
- **Lagerforbrug er kontinuerligt** (pr. aktiv time) og ikke knyttet til enkelte kunde-NPC'er; manuelt arbejde bruger derfor også en lille vareportion.
- **Bilvaskens biler i 3D** er drevet af en simpel tilstandsautomat (ankomst → port åbner → kør ind → vask → kør ud), ikke fysisk bilkørsel.
- **Medarbejderne** følger enkle ruter/stationer og har ikke avanceret pathfinding (kan gå gennem hinanden).
- **Løn** beregnes på **bruttoindtjening** (omsætning), ikke overskud, og afregnes først ved midnat – "Skyldig løn" kan derfor vokse i løbet af dagen.
- **Test:** Spillogikken (pladser, ansæt/fyr, lønreservation, midnatsafregning, bonusvarer, bilvask pr. bil, lagerbestilling med straks betaling og 45 min levering, advarsler i 10 sek., gem/indlæs og gammel-save-migration) er automatisk gennemtestet i headless Chrome, og udseendet er verificeret via skærmbilleder; den faktiske billedhastighed afhænger af computerens grafik.
