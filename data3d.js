/* =========================================================================
   NYC BUSINESS 3D – data3d.js
   Virksomheder, økonomi, medarbejderroller, lager-/indkøbsvarer,
   åbningstider og efterspørgsel.
   ========================================================================= */
(function (root) {
  'use strict';

  const SECONDS_PER_GAME_HOUR = 50;      // 1 spilledag = 20 min, 1 spiltime = 50 sek
  const START_MINUTES = 8 * 60;          // Dag 1 kl. 08:00
  const START_BANK = 25;
  const OFFLINE_CAP_HOURS = 72;
  const EMPLOYEE_UNLOCK_BIZ = 'carwash'; // Medarbejdersystemet låses op ved køb af Bilvask (virksomhed nr. 2)
  const MANUAL_DIVISOR = 2.0;            // manuelt arbejde giver 30 spilminutters omsætning pr. aktion
  const PASSIVE_MANUAL_FACTOR = 0.15;    // lille passiv drift for egne, ubemandede forretninger i åbningstiden
  const STOCK_DELIVERY_MINUTES = 45;     // leveringstid i spilminutter
  const STOCK_UPGRADE_MAX = 4;           // maks. lageropgraderinger pr. virksomhed (+25 % kapacitet pr. niveau)

  const dmap = (o) => Array.from({ length: 24 }, (_, h) => o[h] || 0);

  // uni: shirt, pants, hat, accent, workStyle (ws), pauseAnimation (valgfri), walkAnimation (valgfri)
  function U(shirt, pants, hat, accent, ws, pause, walk) { return { shirt, pants, hat: hat || null, accent: accent || null, ws: ws || 'stand', pause: pause || null, walk: walk || null }; }
  function R(id, name, need, wage, weight, task, uni, mgr) { return { id, name, need, max: need * 2, wage, weight, task, uni, mgr: !!mgr }; }
  // I(navn, indkøbspris pr. enhed, forbrug pr. aktiv time ved efterspørgsel 1,0, kritisk?, ekstra: {startQty, autoQty, autoDefault, reorder, red})
  function I(name, cost, use, critical, extra) { return Object.assign({ name, cost, use, critical: !!critical }, extra || {}); }

  const BIZ_RAW = [
    {
      id: 'lemonade', name: 'Lemonadebod', short: 'Lemonadebod', icon: '🍋', color: '#ffd23f',
      tag: 'Dit gadehjørne · South Side', price: 0, manualName: 'Sælg lemonade', manualIcon: '🍋',
      desc: 'En lille solgul lemonadebod på fortovet. Du står selv bag disken, til medarbejdersystemet låses op ved Bilvask.',
      revenue: 30, expenses: 5, varRate: 0.04,
      demand: dmap({ 8: 0.7, 9: 0.8, 10: 0.9, 11: 1.1, 12: 1.3, 13: 1.4, 14: 1.5, 15: 1.5, 16: 1.4, 17: 1.2, 18: 1.0, 19: 0.7 }),
      roles: [
        R('seller', 'Salgsmedarbejder', 1, 4, 55, 'Sælger lemonade til kunderne ved boden og tager imod betaling.', U('#ffd23f', '#3b4252', 'visor', '#ffffff', 'counter')),
        R('maker', 'Produktionsmedarbejder', 1, 4, 45, 'Laver lemonade, fylder kopper og sørger for citroner, is og sugerør.', U('#fff3d6', '#3b4252', 'cap', '#ffd23f', 'carry'))
      ],
      items: [
        I('Citroner', 0.40, 1.0, true), I('Sukker', 0.20, 0.5), I('Vand', 0.06, 1.0, true), I('Is', 0.15, 0.8),
        I('Plastikkopper', 0.05, 2.0, true), I('Sugerør', 0.02, 1.5), I('Servietter', 0.025, 1.0), I('Låg', 0.04, 1.5), I('Rengøringsmidler', 1.0, 0.08)
      ],
      upgradeCost: 150
    },
    {
      id: 'carwash', name: 'Bilvask', short: 'Bilvask', icon: '🚗', color: '#38bdf8',
      tag: 'Drive-in vaskehal med port', price: 2500, manualName: 'Vask bil', manualIcon: '🫧',
      desc: 'En drive-in bilvask med garageport: bilerne kører selv ind, bliver vasket og kører ud igen. Du får $120 pr. bil – og +20 %, hvis der er polermiddel på lager. Købet låser medarbejdersystemet op!',
      revenue: 180, expenses: 110, varRate: 0.15,
      noManual: true, fixedCost: 30, stockCapBase: 150, baseCarsPerHour: 4.0,
      // Per-bil model: hver vasket bil giver $120. Forbrug pr. bil: 1 Bilshampoo, 2 Vand, 1 Glasrens (alle $10/enhed).
      // Polermiddel er valgfrit: 1 stk. pr. bil → +20 % ($24 ekstra) så længe der er polermiddel på lager.
      perCar: { revenue: 120, bonus: 0.2, needs: { i0: 1, i1: 2, i2: 1 }, polish: { itemId: 'i3', qty: 1 } },
      demand: dmap({ 7: 0.5, 8: 0.8, 9: 1.0, 10: 1.1, 11: 1.2, 12: 1.2, 13: 1.2, 14: 1.2, 15: 1.2, 16: 1.3, 17: 1.3, 18: 1.1, 19: 0.8, 20: 0.5 }),
      roles: [
        R('washer', 'Bilvasker', 2, 15, 32, 'Vasker og skyller bilerne i vaskehallen, når de kører ind gennem porten.', U('#1f6fa8', '#1e293b', 'cap', '#38bdf8', 'patrol', 'spray')),
        R('interior', 'Medarbejder til indvendig rengøring', 1, 13, 18, 'Støvsuger og rengør bilernes kabine indvendigt.', U('#256b8f', '#1e293b', 'cap', '#9adcff', 'clean')),
        R('cashier', 'Kassemedarbejder', 1, 14, 15, 'Tager imod betaling og hjælper kunder i receptionen.', U('#f1f5ff', '#1f2937', 'visor', '#38bdf8', 'counter')),
        R('maintenance', 'Vedligeholdelsesmedarbejder', 1, 19, 15, 'Kontrollerer porten, maskiner, pumper og udstyr i vaskehallen.', U('#475569', '#1e293b', 'hardhat', '#f59e0b', 'patrol', 'spark')),
        R('manager', 'Bilvaskechef', 1, 34, 20, 'Står for den daglige drift, bemanding og kvalitet i bilvasken.', U('#0f3b5c', '#111827', 'hardhat', '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Bilshampoo', 10, 0, true, { startQty: 20, autoQty: 25, reorder: 8, red: 3 }),
        I('Vand', 10, 0, true, { startQty: 40, autoQty: 50, reorder: 16, red: 6 }),
        I('Glasrens', 10, 0, true, { startQty: 20, autoQty: 25, reorder: 8, red: 3 }),
        I('Polermiddel', 15, 0, false, { startQty: 0, autoDefault: false, autoQty: 25, reorder: 5, red: 2 })
      ],
      upgradeCost: 500
    },
    {
      id: 'pizza', name: 'Pizzeria', short: 'Pizzeria', icon: '🍕', color: '#ff6b5c',
      tag: 'Klassisk New York-pizzeria', price: 12000, manualName: 'Bag pizza', manualIcon: '🍕',
      desc: 'Klassisk hjørnepizzeria med stenovn, rødternede borde, åbent køkken og udbringning.',
      revenue: 650, expenses: 500, varRate: 0.35,
      demand: dmap({ 11: 0.6, 12: 0.9, 13: 1.0, 14: 0.9, 15: 0.8, 16: 0.9, 17: 1.2, 18: 1.5, 19: 1.7, 20: 1.7, 21: 1.5, 22: 1.0 }),
      roles: [
        R('pizzaiolo', 'Pizzakok', 2, 26, 28, 'Laver pizzaer ved arbejdsbordet med frisk dej, sauce og ost.', U('#ffffff', '#1f2937', 'chef', '#d63b3b', 'cook')),
        R('cashier', 'Kassemedarbejder', 1, 17, 18, 'Tager imod bestillinger og betaling ved kassen.', U('#143a2a', '#111827', 'visor', '#ffe9d6', 'counter')),
        R('helper', 'Køkkenmedhjælper', 1, 15, 16, 'Forbereder ingredienser og holder køkkenet organiseret.', U('#e8eef8', '#1f2937', 'cap', '#ffb347', 'carry')),
        R('delivery', 'Leveringsmedarbejder', 1, 16, 16, 'Pakker pizzaer og bringer ordrer ud til kunderne.', U('#c2410c', '#1f2937', 'cap', '#ffd23f', 'patrol', 'lift', 'carry')),
        R('manager', 'Pizzeria-chef', 1, 34, 22, 'Leder pizzeriaet, planlægger vagter og holder dampen oppe.', U('#2b2f3a', '#111827', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Pizzadej', 1.8, 14, true), I('Tomatsauce', 1.5, 10, true), I('Mozzarella', 3.2, 8, true), I('Pepperoni', 4, 2.5), I('Skinke', 4.5, 2),
        I('Champignon', 2.5, 2), I('Løg', 1, 2.5), I('Peberfrugt', 3, 1.2), I('Oliven', 4, 0.8), I('Mel', 1.2, 2), I('Madolie', 2.5, 1.2),
        I('Pizzabakker', 0.6, 10, true), I('Servietter', 0.1, 8), I('Sodavand', 1.2, 8)
      ],
      upgradeCost: 1800
    },
    {
      id: 'grocery', name: 'Lille supermarked', short: 'Supermarked', icon: '🛒', color: '#4ade80',
      tag: 'Supermarked på hjørnet', price: 35000, manualName: 'Scan varer', manualIcon: '🛒',
      desc: 'Et levende supermarked med frugt og grønt, kølediske, hylder og flere kasser.',
      revenue: 1500, expenses: 1300, varRate: 0.72,
      demand: dmap({ 7: 0.7, 8: 0.9, 9: 0.9, 10: 0.9, 11: 1.0, 12: 1.1, 13: 1.0, 14: 0.9, 15: 1.0, 16: 1.1, 17: 1.3, 18: 1.4, 19: 1.2, 20: 0.9, 21: 0.6 }),
      roles: [
        R('cashier', 'Kassemedarbejder', 2, 17, 28, 'Scanner varer ved kassen og tager imod betaling.', U('#2f9e5b', '#1f2937', 'visor', '#fff3dc', 'counter')),
        R('stocker', 'Vareopfylder', 2, 15, 26, 'Henter kasser fra lageret og fylder hylder og kølediske op.', U('#1f6b46', '#1e293b', 'cap', '#ffd23f', 'carry')),
        R('warehouse', 'Lagermedarbejder', 1, 16, 16, 'Modtager leverancer og organiserer varerne på lageret.', U('#3b4a5e', '#111827', 'cap', '#9adcff', 'patrol', 'lift', 'carry')),
        R('cleaner', 'Rengøringspersonale', 1, 13, 13, 'Rengør gulve, hylder og kundetoilettet.', U('#2f6f8f', '#1e293b', null, '#9adcff', 'clean')),
        R('manager', 'Butikschef', 1, 32, 17, 'Holder øje med butikkens drift, lager og medarbejdere.', U('#123326', '#111827', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Frugt og grøntsager', 18, 5.5, true), I('Mejeriprodukter', 14, 5, true), I('Drikkevarer', 12, 6), I('Snacks', 16, 4), I('Dagligvarer', 15, 6, true),
        I('Husholdningsprodukter', 20, 3.5), I('Frosne varer', 22, 3), I('Brød og bagværk', 10, 4), I('Konserves', 9, 4)
      ],
      upgradeCost: 4500
    },
    {
      id: 'gas', name: 'Benzinstation', short: 'Benzinstation', icon: '⛽', color: '#f59e0b',
      tag: 'Døgnåben tankstation', price: 85000, manualName: 'Tank & betal', manualIcon: '⛽',
      desc: 'Døgnåben benzinstation med tankanlæg, butik og kundetoilet.',
      revenue: 3500, expenses: 3150, varRate: 0.82,
      demand: dmap({ 0: 0.35, 1: 0.28, 2: 0.25, 3: 0.25, 4: 0.30, 5: 0.45, 6: 0.80, 7: 1.20, 8: 1.40, 9: 1.00, 10: 0.90, 11: 0.95, 12: 1.05, 13: 1.00, 14: 0.95, 15: 1.00, 16: 1.20, 17: 1.45, 18: 1.30, 19: 1.05, 20: 0.85, 21: 0.75, 22: 0.60, 23: 0.45 }),
      roles: [
        R('cashier', 'Kassemedarbejder', 1, 17, 26, 'Arbejder i stationens butik og tager imod betaling.', U('#d92d2d', '#111827', 'visor', '#fff', 'counter')),
        R('shop', 'Butiksmedarbejder', 1, 16, 24, 'Fylder køleskabe og hylder op i butikken.', U('#b91c1c', '#1e293b', 'cap', '#ffd23f', 'carry')),
        R('maintenance', 'Vedligeholdelsesmedarbejder', 1, 19, 18, 'Tjekker benzinstandere, tankanlæg og vedligeholder forpladsen.', U('#1f2937', '#111827', 'hardhat', '#ffd23f', 'patrol', 'spark', 'carry')),
        R('cleaner', 'Rengøringspersonale', 1, 13, 14, 'Rengør butikken og stationens udendørsarealer.', U('#2f6f8f', '#1e293b', null, '#9adcff', 'clean')),
        R('manager', 'Benzinstationschef', 1, 34, 18, 'Holder styr på den daglige drift og økonomi på stationen.', U('#7f1d1d', '#111827', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Almindelig benzin', 120, 6, true), I('Premiumbenzin', 150, 4), I('Diesel', 130, 5, true), I('Snacks', 16, 6), I('Sodavand', 12, 6),
        I('Kaffe', 9, 5), I('Madvarer', 14, 4), I('Bilplejeprodukter', 18, 3), I('Rengøringsmidler', 12, 2)
      ],
      upgradeCost: 9000
    },
    {
      id: 'restaurant', name: 'Restaurant', short: 'Restaurant', icon: '🍽️', color: '#ff5c8a',
      tag: 'Elegant restaurant', price: 180000, manualName: 'Server gæst', manualIcon: '🍽️',
      desc: 'En elegant restaurant med spisesal, bar, stort køkken og personaleområde.',
      revenue: 6000, expenses: 5300, varRate: 0.45,
      demand: dmap({ 11: 0.6, 12: 0.9, 13: 1.0, 14: 0.7, 15: 0.6, 16: 0.7, 17: 0.9, 18: 1.2, 19: 1.6, 20: 1.7, 21: 1.5, 22: 0.9 }),
      roles: [
        R('waiter', 'Tjener', 2, 22, 24, 'Tager imod bestillinger, serverer mad og rydder borde.', U('#ffffff', '#1f2937', null, '#7a2f3c', 'serve')),
        R('cook', 'Kok', 2, 26, 20, 'Tilbereder mad i køkkenet ved komfur, grill og arbejdsborde.', U('#ffffff', '#1f2937', 'chef', '#ffffff', 'cook')),
        R('souschef', 'Køkkenchef', 1, 38, 14, 'Leder køkkenet og holder styr på madproduktion og hygiejne.', U('#f1f5ff', '#111827', 'chef', '#ffcf5c', 'cook')),
        R('dishwasher', 'Opvasker', 1, 15, 10, 'Henter beskidt service og vasker tallerkener, glas og bestik.', U('#5b6577', '#1e293b', null, '#9adcff', 'sink')),
        R('cashier', 'Kassemedarbejder', 1, 17, 12, 'Tager imod betaling og reservationer ved indgangen.', U('#7a2f3c', '#111827', 'visor', '#ffe6a8', 'counter')),
        R('cleaner', 'Rengøringspersonale', 1, 13, 8, 'Rengør restaurantens lokaler og toiletter.', U('#2f6f8f', '#1e293b', null, '#9adcff', 'clean')),
        R('manager', 'Restaurantchef', 1, 48, 12, 'Holder styr på medarbejderne, indkøb og restaurantens drift.', U('#3b1e29', '#111827', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Kød', 22, 8, true), I('Grøntsager', 8, 10, true), I('Mejeriprodukter', 12, 6), I('Forskellige madvarer', 15, 8, true), I('Krydderier', 6, 4),
        I('Drikkevarer', 10, 14), I('Servietter', 0.5, 20), I('Takeaway-emballage', 1.2, 15), I('Rengøringsmidler', 12, 2)
      ],
      upgradeCost: 16000
    },
    {
      id: 'clothing', name: 'Tøjbutik', short: 'Tøjbutik', icon: '👗', color: '#c084fc',
      tag: 'Moderne modebutik', price: 350000, manualName: 'Betjen kunde', manualIcon: '👗',
      desc: 'En moderne tøjbutik med stativer, mannequiner, prøverum og lager.',
      revenue: 8000, expenses: 7100, varRate: 0.62,
      demand: dmap({ 9: 0.6, 10: 0.8, 11: 0.9, 12: 1.0, 13: 1.0, 14: 1.0, 15: 1.0, 16: 1.1, 17: 1.3, 18: 1.4, 19: 1.1, 20: 0.7 }),
      roles: [
        R('sales', 'Salgsmedarbejder', 2, 18, 34, 'Hjælper kunder med tøj, størrelser og prøverum.', U('#2c2d42', '#1f2937', null, '#f0a3c0', 'serve')),
        R('cashier', 'Kassemedarbejder', 1, 17, 24, 'Betjener kunder ved kassen og pakker tøjet i poser.', U('#2c2d42', '#111827', 'visor', '#f0a3c0', 'counter')),
        R('warehouse', 'Lagermedarbejder', 1, 16, 16, 'Modtager leverancer og holder styr på tøj på lageret.', U('#4b4d66', '#111827', 'cap', '#9adcff', 'carry')),
        R('cleaner', 'Rengøringspersonale', 1, 13, 10, 'Holder butikken ren og ryddelig.', U('#2f6f8f', '#1e293b', null, '#9adcff', 'clean')),
        R('manager', 'Butikschef', 1, 34, 16, 'Står for butikkens daglige drift, indkøb og personale.', U('#1f2033', '#111827', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('T-shirts', 22, 10, true), I('Bukser', 45, 6), I('Jakker', 90, 3), I('Hættetrøjer', 60, 4), I('Sko', 110, 3, true),
        I('Accessories', 35, 4), I('Bøjler', 4, 10), I('Indkøbsposer', 1, 20), I('Prismærker', 1.5, 15)
      ],
      upgradeCost: 28000
    },
    {
      id: 'office', name: 'Kontorbygning', short: 'Kontorbygning', icon: '🏢', color: '#60a5fa',
      tag: 'Kontorbygning med lobby', price: 750000, manualName: 'Udlej kontor', manualIcon: '🏢',
      desc: 'En kontorbygning med højt til loftet, reception, åbent kontor, mødelokale og teknikrum.',
      revenue: 14000, expenses: 11000, varRate: 0.10,
      demand: dmap({ 7: 0.8, 8: 1.0, 9: 1.1, 10: 1.1, 11: 1.1, 12: 1.05, 13: 1.0, 14: 1.0, 15: 0.95, 16: 0.9, 17: 0.85, 18: 0.65 }),
      roles: [
        R('receptionist', 'Receptionist', 1, 18, 26, 'Tager imod gæster og hjælper besøgende i lobbyen.', U('#1e2a4a', '#111827', null, '#9adcff', 'counter')),
        R('guard', 'Sikkerhedsvagt', 1, 20, 20, 'Holder øje med bygningen og patruljerer i lobby og gange.', U('#111827', '#0b1220', 'cap', '#ffcf5c', 'guard')),
        R('cleaner', 'Rengøringspersonale', 1, 13, 16, 'Rengør kontorer, mødelokaler og fællesområder.', U('#2f6f8f', '#1e293b', null, '#9adcff', 'clean')),
        R('maintenance', 'Vedligeholdelsesmedarbejder', 1, 19, 18, 'Vedligeholder bygningen og ordner små reparationer.', U('#3b4a5e', '#111827', 'cap', '#ffd23f', 'patrol', 'spark', 'carry')),
        R('manager', 'Bygningschef', 1, 40, 20, 'Organiserer bygningens drift, lejekontrakter og personale.', U('#243356', '#111827', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Rengøringsmidler', 12, 2), I('Toiletpapir', 8, 4, true), I('Printerpapir', 25, 6), I('Printertoner', 90, 2), I('Lyspærer', 15, 3),
        I('Ventilationsfiltre', 40, 2), I('Kaffe', 18, 6), I('Te', 12, 4), I('Vand', 10, 5), I('Kontorartikler', 15, 4)
      ],
      upgradeCost: 55000
    },
    {
      id: 'construction', name: 'Byggevirksomhed', short: 'Byggefirma', icon: '🏗️', color: '#fb923c',
      tag: 'Hovedkontor, garage og materialelager', price: 2000000, manualName: 'Afslut entreprise', manualIcon: '🏗️',
      desc: 'En byggevirksomhed med kontor, garage med arbejdskøretøjer, materialelager og kran udenfor.',
      revenue: 35000, expenses: 30000, varRate: 0.62,
      demand: dmap({ 6: 0.5, 7: 0.9, 8: 1.1, 9: 1.1, 10: 1.1, 11: 1.0, 12: 0.9, 13: 1.0, 14: 1.1, 15: 1.1, 16: 1.0, 17: 0.8 }),
      roles: [
        R('worker', 'Bygningsarbejder', 3, 22, 30, 'Arbejder på byggepladser og i værkstedet med konstruktioner.', U('#f97316', '#1e293b', 'hardhat', '#fde047', 'lift')),
        R('engineer', 'Ingeniør', 1, 38, 16, 'Beregner konstruktioner og tegner løsninger på kontoret.', U('#1d4ed8', '#111827', 'hardhat', '#fde047', 'type')),
        R('architect', 'Arkitekt', 1, 40, 14, 'Designer bygninger og arbejder med byggeplaner.', U('#7c3aed', '#1e293b', null, '#e9d5ff', 'type')),
        R('trucker', 'Lastbilchauffør', 1, 22, 12, 'Transporterer materialer mellem lager og byggepladser.', U('#374151', '#111827', 'cap', '#fb923c', 'carry')),
        R('sitelead', 'Byggeleder', 1, 45, 14, 'Holder øje med arbejdet, tidsplaner og sikkerhed.', U('#f8fafc', '#1e293b', 'hardhat', '#ef4444', 'manage')),
        R('clerk', 'Kontormedarbejder', 1, 18, 14, 'Tager telefoner, fakturaer og planlægger møder.', U('#e5e7eb', '#1f2937', null, '#fb923c', 'type'))
      ],
      items: [
        I('Beton', 45, 10, true), I('Cement', 25, 8), I('Mursten', 18, 10), I('Træ', 30, 8), I('Stål', 60, 8, true), I('Glas', 50, 4),
        I('Isolering', 25, 5), I('Gipsplader', 15, 6), I('Fliser', 35, 4), I('Tagmaterialer', 40, 4), I('Kabler', 30, 4), I('Rør', 25, 5),
        I('Værktøj', 80, 3), I('Sikkerhedsudstyr', 60, 2)
      ],
      upgradeCost: 140000
    },
    {
      id: 'factory', name: 'Bilfabrik', short: 'Bilfabrik', icon: '🏭', color: '#f87171',
      tag: 'Industriel bilfabrik', price: 8000000, manualName: 'Byg bil', manualIcon: '🏭',
      desc: 'En enorm bilfabrik med samlebånd, robotarme, lakeringsområde og kvalitetskontrol – i drift døgnet rundt.',
      revenue: 100000, expenses: 88000, varRate: 0.72,
      demand: dmap({ 0: 0.85, 1: 0.80, 2: 0.80, 3: 0.80, 4: 0.85, 5: 0.90, 6: 0.95, 7: 1.00, 8: 1.05, 9: 1.05, 10: 1.05, 11: 1.05, 12: 1.00, 13: 1.05, 14: 1.05, 15: 1.05, 16: 1.05, 17: 1.00, 18: 0.95, 19: 0.95, 20: 0.95, 21: 0.90, 22: 0.90, 23: 0.90 }),
      roles: [
        R('worker', 'Fabriksarbejder', 3, 22, 28, 'Arbejder ved produktionslinjen og holder flowet i gang.', U('#334155', '#111827', 'hardhat', '#f87171', 'lift')),
        R('assembly', 'Samlebåndsarbejder', 3, 20, 26, 'Samler bildele og overvåger samlebåndet.', U('#475569', '#111827', 'hardhat', '#fbbf24', 'cook')),
        R('mechanic', 'Mekaniker', 1, 26, 16, 'Skruer, svejser og justerer bilerne ved værkstedet.', U('#1f2937', '#0b1220', 'welder', '#f97316', 'spark')),
        R('qc', 'Kvalitetskontrollør', 1, 24, 14, 'Undersøger de færdige biler og tjekker kvaliteten.', U('#f8fafc', '#1f2937', null, '#22c55e', 'patrol', 'type')),
        R('warehouse', 'Lagermedarbejder', 1, 18, 8, 'Organiserer motorer, dæk og reservedele på lageret.', U('#57534e', '#1e293b', 'cap', '#fbbf24', 'carry')),
        R('manager', 'Fabrikschef', 1, 50, 8, 'Leder fabrikken, planlægger produktionen og indkøb.', U('#0f172a', '#111827', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Motorer', 1800, 6, true), I('Gearkasser', 1200, 6, true), I('Dæk', 180, 16), I('Fælge', 140, 16), I('Ruder', 150, 5), I('Bildøre', 220, 10),
        I('Karosseridele', 350, 10, true), I('Sæder', 260, 5), I('Rat', 110, 5), I('Instrumentbrætter', 300, 5), I('Batterier', 280, 5), I('Kabler', 25, 12),
        I('Bremser', 160, 5, true), I('Lygter', 100, 10), I('Spejle', 60, 10), I('Stål', 40, 16), I('Aluminium', 50, 16), I('Plast', 14, 20), I('Glas', 45, 8),
        I('Lak og maling', 30, 8), I('Lim', 12, 8), I('Skruer og bolte', 6, 30)
      ],
      upgradeCost: 450000
    },
    {
      id: 'tech', name: 'Teknologivirksomhed', short: 'Teknologi', icon: '💻', color: '#22d3ee',
      tag: 'Moderne kontorbygning med serverrum', price: 30000000, manualName: 'Lever release', manualIcon: '💻',
      desc: 'En moderne teknologivirksomhed med åbent kontor, udviklingsafdeling, serverrum og konferencerum.',
      revenue: 300000, expenses: 260000, varRate: 0.25,
      demand: dmap({ 0: 0.85, 1: 0.85, 2: 0.85, 3: 0.85, 4: 0.85, 5: 0.85, 6: 0.90, 7: 0.95, 8: 1.00, 9: 1.05, 10: 1.05, 11: 1.05, 12: 1.05, 13: 1.05, 14: 1.05, 15: 1.05, 16: 1.05, 17: 1.05, 18: 1.05, 19: 1.05, 20: 1.05, 21: 1.00, 22: 0.95, 23: 0.90 }),
      roles: [
        R('dev', 'Softwareudvikler', 3, 48, 34, 'Arbejder ved computeren med software og nye features.', U('#1e293b', '#0f172a', null, '#22d3ee', 'type')),
        R('it', 'IT-tekniker', 1, 34, 18, 'Vedligeholder servere, netværk og hjælper kolleger med teknik.', U('#334155', '#0f172a', 'cap', '#22d3ee', 'patrol', 'spark', 'carry')),
        R('designer', 'Designer', 1, 36, 16, 'Arbejder med virksomhedens digitale design og brugeroplevelse.', U('#4b3a6b', '#111827', null, '#c084fc', 'type')),
        R('office', 'Kontormedarbejder', 1, 19, 12, 'Tager imod besøgende, telefoner og administrative opgaver.', U('#1e2a4a', '#111827', null, '#9adcff', 'counter')),
        R('project', 'Projektleder', 1, 50, 12, 'Organiserer udviklingsprojekter, møder og deadlines.', U('#1f2937', '#111827', null, '#ffcf5c', 'manage')),
        R('ceo', 'Virksomhedschef', 1, 80, 8, 'Styrer virksomhedens overordnede drift, strategi og økonomi.', U('#0b1220', '#111827', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Computere', 3500, 2, true), I('Bærbare computere', 2800, 2), I('Skærme', 800, 3), I('Tastaturer', 150, 4), I('Mus', 80, 4), I('Servere', 6000, 2, true),
        I('Serverracks', 2500, 2), I('Netværksudstyr', 1200, 2, true), I('Routere', 600, 2), I('Kabler', 20, 6), I('SSD\'er', 300, 3), I('Harddiske', 250, 3),
        I('RAM', 180, 4), I('Reservedele', 200, 3), I('Kontorartikler', 30, 6)
      ],
      upgradeCost: 1500000
    },
    {
      id: 'bank', name: 'Bank', short: 'Bank', icon: '🏦', color: '#fbbf24',
      tag: 'Professionel bank på hjørnet', price: 100000000, manualName: 'Betjen bankkunde', manualIcon: '🏦',
      desc: 'Spillets største og mest detaljerede virksomhed: marmorgulv, skranker, rådgivningslokaler, kontorer, pengeskab og personaleområde.',
      revenue: 800000, expenses: 700000, varRate: 0.40,
      demand: dmap({ 8: 0.7, 9: 1.1, 10: 1.15, 11: 1.1, 12: 1.05, 13: 1.0, 14: 1.0, 15: 0.95, 16: 0.85, 17: 0.75, 18: 0.65, 19: 0.45 }),
      roles: [
        R('advisor', 'Bankrådgiver', 2, 40, 32, 'Mødes med kunder i rådgivningsområdet og hjælper dem.', U('#1f2a44', '#111827', null, '#fbbf24', 'serve')),
        R('service', 'Kundeservicemedarbejder', 2, 24, 22, 'Betjener kunder ved skranken og hjælper med spørgsmål.', U('#27406b', '#111827', null, '#9adcff', 'counter')),
        R('finance', 'Finansiel rådgiver', 1, 48, 18, 'Arbejder med bankens og kundernes økonomi og investeringer.', U('#111827', '#0b1220', null, '#fbbf24', 'type')),
        R('guard', 'Sikkerhedsvagt', 1, 24, 12, 'Holder øje med banken og patruljerer i lobbyen.', U('#0b1220', '#05070f', 'cap', '#ffcf5c', 'guard')),
        R('cleaner', 'Rengøringspersonale', 1, 14, 6, 'Rengør bankens lokaler og toiletter.', U('#2f6f8f', '#1e293b', null, '#9adcff', 'clean')),
        R('manager', 'Bankchef', 1, 85, 10, 'Står for bankens overordnede drift, indkøb og personale.', U('#0b1220', '#05070f', null, '#ffcf5c', 'manage'), true)
      ],
      items: [
        I('Printerpapir', 25, 20), I('Blæk', 120, 8), I('Kontorartikler', 25, 10), I('Mapper', 12, 8), I('Kuverter', 8, 8), I('Materialer til betalingskort', 150, 10, true),
        I('Printere', 700, 2), I('Computere', 3500, 3, true), I('Netværksudstyr', 1800, 2, true), I('Sikkerhedsudstyr', 2000, 2), I('Rengøringsmidler', 15, 2), I('Toiletartikler', 10, 4)
      ],
      upgradeCost: 5000000
    }
  ];

  function niceRound(x) {
    if (!(x > 0)) return 0;
    if (x < 100) return Math.max(5, Math.round(x / 5) * 5);
    const p = Math.pow(10, Math.floor(Math.log10(x)));
    const m = x / p;
    const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    let best = steps[0];
    for (const s of steps) if (Math.abs(s - m) < Math.abs(best - m)) best = s;
    return Math.round(best * p);
  }
  const r2 = (x) => Math.round(x * 100) / 100;

  const byId = {};
  const businesses = BIZ_RAW.map((raw, index) => {
    const def = Object.assign({}, raw);
    def.index = index;
    const sumRaw = def.demand.reduce((a, b) => a + b, 0);
    def.demandMean = sumRaw / 24;
    def.dNorm = def.demand.map((v) => v / def.demandMean);
    def.openHoursBase = def.demand.filter((v) => v > 0).length;
    def.baseWages = def.roles.reduce((a, r) => a + r.need * r.wage, 0);
    const wsum = def.roles.reduce((a, r) => a + r.weight, 0);
    def.roles.forEach((r) => { r.share = r.weight / wsum; r.max = r.need * 2; });
    // ---- lager / indkøb ----
    def.items = (raw.items || []).map((it, i) => {
      const start = it.startQty != null ? it.startQty : Math.max(10, Math.ceil(it.use * 12));
      return {
        id: 'i' + i, name: it.name, cost: it.cost, use: it.use, critical: !!it.critical,
        start,
        reorder: it.reorder != null ? it.reorder : Math.max(8, Math.round(start * 0.4)),
        red: it.red != null ? it.red : Math.max(3, Math.round(start * 0.15)),
        autoQty: it.autoQty != null ? it.autoQty : Math.min(100, Math.max(10, Math.ceil(start / 25) * 25)),
        autoDefault: it.autoDefault !== false
      };
    });
    def.cogsRef = r2(def.items.reduce((a, it) => a + it.cost * it.use, 0));           // vareforbrug pr. aktiv time ved kapacitet 1,0
    def.stockStartTotal = def.items.reduce((a, it) => a + it.start, 0);
    def.stockCapBase = raw.stockCapBase || Math.ceil((def.stockStartTotal * 1.45 + 10) / 10) * 10; // lagerkapacitet i enheder (niveau 0)
    def.stockUpgradeCost = raw.upgradeCost || 500;
    def.stockUpgradeMax = STOCK_UPGRADE_MAX;
    // Faste udgifter afstemmes så de samlede udgifter ved basisbemanding er uændrede:
    // løn (gns.) + vareforbrug (gns.) + faste udgifter = def.expenses
    // (virksomheder med per-bil-model, fx Bilvask, kan angive fixedCost direkte)
    def.fixed = raw.fixedCost != null ? raw.fixedCost : r2(def.expenses - def.baseWages * (def.openHoursBase / 24) - def.cogsRef);
    if (def.fixed < 0) { def.fixed = 0; }
    byId[def.id] = def;
    return def;
  });

  // Objectives / milepæle
  const MILESTONES = [
    { id: 'm1', icon: '🍋', title: 'Første salg', desc: 'Sælg din første lemonade bag boden.', goal: { type: 'manualClicks', n: 1 } },
    { id: 'm2', icon: '🚗', title: 'Første opkøb', desc: 'Køb Bilvask – og lås medarbejdersystemet op!', goal: { type: 'ownedBiz', biz: 'carwash' } },
    { id: 'm3', icon: '🍕', title: 'Pizzakongen', desc: 'Køb Pizzeria.', goal: { type: 'ownedBiz', biz: 'pizza' } },
    { id: 'm4', icon: '🛒', title: 'Supermarkedet', desc: 'Køb Lille supermarked.', goal: { type: 'ownedBiz', biz: 'grocery' } },
    { id: 'm5', icon: '⛽', title: 'Benzinstationen', desc: 'Køb Benzinstation.', goal: { type: 'ownedBiz', biz: 'gas' } },
    { id: 'm6', icon: '🍽️', title: 'Restauranten', desc: 'Køb Restaurant.', goal: { type: 'ownedBiz', biz: 'restaurant' } },
    { id: 'm7', icon: '👥', title: 'Første ansatte', desc: 'Ansæt din første medarbejder via administrationen.', goal: { type: 'staffAny', n: 1 } },
    { id: 'm8', icon: '👗', title: 'Tøjbutikken', desc: 'Køb Tøjbutik.', goal: { type: 'ownedBiz', biz: 'clothing' } },
    { id: 'm9', icon: '🏢', title: 'Kontorbygningen', desc: 'Køb Kontorbygning.', goal: { type: 'ownedBiz', biz: 'office' } },
    { id: 'm10', icon: '🏗️', title: 'Bygherren', desc: 'Køb Byggevirksomhed.', goal: { type: 'ownedBiz', biz: 'construction' } },
    { id: 'm11', icon: '🏭', title: 'Bilfabrikanten', desc: 'Køb Bilfabrik.', goal: { type: 'ownedBiz', biz: 'factory' } },
    { id: 'm12', icon: '💻', title: 'Tech-mogulen', desc: 'Køb Teknologivirksomhed.', goal: { type: 'ownedBiz', biz: 'tech' } },
    { id: 'm13', icon: '🏦', title: 'Wall Street-legenden', desc: 'Køb Bank.', goal: { type: 'ownedBiz', biz: 'bank' } },
    { id: 'm14', icon: '👑', title: 'Hele New Yorks forretningsliv', desc: 'Eje alle 12 virksomheder.', goal: { type: 'bizCount', n: 12 } }
  ];

  /* ------------------------- økonomiske funktioner ---------------------- */
  function makeLedger() { return { rev: 0, wages: 0, variable: 0, fixed: 0, cogs: 0 }; }
  function totalStaff(def, staff) {
    let n = 0; const counts = [];
    for (const r of def.roles) { const c = (staff && staff[r.id]) || 0; counts.push(c); n += c; }
    return { n, counts };
  }
  function capacityOf(def, staff, unlocked) {
    if (!unlocked) return 0;
    let cap = 0;
    for (const r of def.roles) {
      const c = (staff && staff[r.id]) || 0;
      if (c <= 0) continue;
      cap += r.share * Math.min(c / r.need, 2);
    }
    return cap;
  }
  function isOpenAt(def, hour) { return def.dNorm[hour] > 1e-9; }
  function hoursText(def) {
    const mask = def.dNorm.map((d, h) => (d > 1e-9 ? 1 : 0));
    const open = mask.reduce((a, b) => a + b, 0);
    if (open === 0) return 'Lukket';
    if (open === 24) return 'Døgnåben (24 timer)';
    const hm = (h) => String(((h % 24) + 24) % 24).padStart(2, '0') + ':00';
    const runs = []; let start = -1;
    for (let h = 0; h < 24; h++) {
      if (mask[h] && start < 0) start = h;
      if (!mask[h] && start >= 0) { runs.push([start, h]); start = -1; }
    }
    if (start >= 0) runs.push([start, 24]);
    if (runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][1] === 24) {
      const last = runs.pop(); runs[0] = [last[0], runs[0][1] + 24];
    }
    return runs.map(([a, b]) => hm(a) + '–' + hm(b)).join(', ');
  }
  function nextOpenHours(def, hour) {
    for (let k = 0; k < 24; k++) if (isOpenAt(def, (hour + k) % 24)) return k;
    return 0;
  }
  // Åbningstidens start/slut som timer (0..24) – bruges til vagtplaner
  function openRange(def) {
    let s = -1, e = -1;
    for (let h = 0; h < 24; h++) if (isOpenAt(def, h)) { if (s < 0) s = h; e = h + 1; }
    if (s < 0) return { s: 0, e: 24 };
    return { s, e };
  }
  // Vagtplan-presets: 'full' = hele åbningstiden, 'early' = første halvdel, 'late' = anden halvdel
  function shiftRange(def, shift) {
    const r = openRange(def);
    if (shift === 'early') return { s: r.s, e: Math.ceil((r.s + r.e) / 2) };
    if (shift === 'late') return { s: Math.floor((r.s + r.e) / 2), e: r.e };
    return r;
  }
  // Timebaserede tal for en virksomhed (kapacitet = medarbejderdækning 0..2)
  function computeHour(def, staff, hour, capacity) {
    const d = def.dNorm[hour];
    const open = d > 1e-9;
    const autoRev = open ? def.revenue * d * capacity : 0;
    const wages = open ? def.roles.reduce((a, r) => a + ((staff && staff[r.id]) || 0) * r.wage, 0) : 0;
    const variable = def.varRate * autoRev;
    const fixed = def.fixed;
    return { open, d, autoRev, wages, variable, fixed, expenses: wages + variable + fixed, net: autoRev - wages - variable - fixed };
  }
  function computeAvg(def, staff, capacity) {
    const avgAuto = def.revenue * capacity;
    let wages = 0;
    for (const r of def.roles) wages += ((staff && staff[r.id]) || 0) * r.wage;
    const wagesAvg = wages * (def.openHoursBase / 24);
    const varAvg = def.varRate * avgAuto;
    const fixedAvg = def.fixed;
    return { avgAuto, wagesAvg, varAvg, fixedAvg, expensesAvg: wagesAvg + varAvg + fixedAvg, netAvg: avgAuto - wagesAvg - varAvg - fixedAvg };
  }
  function manualValue(def, hour) {
    const d = def.dNorm[hour];
    if (d <= 1e-9) return 0;
    return Math.max(1, Math.round(def.revenue * d / MANUAL_DIVISOR));
  }
  // ---- lagerfunktioner ----
  function stockCapacity(def, level) { return Math.round(def.stockCapBase * (1 + 0.25 * (level || 0))); }
  function stockUpgradeCost(def, level) {
    if (level >= def.stockUpgradeMax) return null;
    return Math.round(def.stockUpgradeCost * (1 + level * 0.85));
  }
  function stockDefaults(def) {
    const items = {}, auto = {};
    for (const it of def.items) { items[it.id] = it.start; auto[it.id] = it.autoDefault !== false; }
    return { level: 0, items, auto };
  }
  function stockCogsBase(def) { return def.cogsRef; }

  const DATA3D = {
    SECONDS_PER_GAME_HOUR, START_MINUTES, START_BANK, OFFLINE_CAP_HOURS, EMPLOYEE_UNLOCK_BIZ,
    MANUAL_DIVISOR, PASSIVE_MANUAL_FACTOR, STOCK_DELIVERY_MINUTES, STOCK_UPGRADE_MAX,
    businesses, byId, MILESTONES,
    makeLedger, totalStaff, capacityOf, isOpenAt, hoursText, nextOpenHours, computeHour, computeAvg, manualValue, niceRound,
    openRange, shiftRange, stockCapacity, stockUpgradeCost, stockDefaults, stockCogsBase
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = DATA3D; else root.DATA3D = DATA3D;
})(typeof window !== 'undefined' ? window : globalThis);
