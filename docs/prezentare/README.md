# RingLab · Prezentarea lucrării de licență

Un jucător vrea să păstreze pilotul preferat și acceptă să piardă cel mult 5% la viteză pentru o accelerație mai bună. Cum alege o configurație cu piesele pe care le are deja?

Întrebarea lucrării este cum putem verifica dacă recomandarea respectă ordinea priorităților și toleranțele jucătorului când timpul de calcul este limitat. Jocul de curse oferă un studiu de caz cu restricții de compatibilitate, date care se schimbă între versiuni și multe combinații posibile.

## Prezentarea pe scurt

[RingLab pe scurt](pe-scurt.html) păstrează cele 17 capitole ale scenariului actualizat, cu valorile numerice scrise în cifre. Secțiunile despre verificarea algoritmului și limitele căutării se pot deschide separat. Primele 2 clipuri arată colecția personală și crearea configurației pentru Tails. În al treilea clip, trec cu mouse-ul peste accesoriul Speed Character Kit și peste valorile modificate la Proto Man. Viteza crește de la 41 la 48, iar accelerația scade de la 44 la 39. Apoi caut „Vector”, filtrez după piesele de la Buster M, votez, adaug configurația la favorite și creez o copie.

Cele 2 capturi și [diagrama API-ului public](figuri/api-clasament.svg) se pot mări. Diagramele din text explică sursa de rezervă pentru anunțuri, voturile și eliminarea combinațiilor care nu ating pragul de viteză. În exemplul cu 3 variante, modifică pierderea admisă între 0% și 10% pentru a vedea cum se schimbă rezultatul.

Rulează `node docs/prezentare/exporta-ghid.mjs --scurt` pentru a crea fișierul independent `RingLab-pe-scurt.html`. Clipurile sunt incluse și se pot reda fără internet. Pentru versiunea de 6 pagini, tipărește în PDF din Chrome la scară 100%, pe A4, fără anteturile și subsolurile browserului. PDF-ul păstrează capturile și diagramele, iar graficul folosește valoarea de 5%. Capitolele 15 și 16 apar doar în HTML.

## Ghidul vizual

[Ghidul în 17 capitole](ghid-vizual.html) păstrează textul scenariului actualizat. Capturile se pot mări, iar cele cinci clipuri fără sunet arată explorarea și copierea configurațiilor, gestionarea colecției, crearea unei configurații cu Tails, recomandarea și votul. În capitolul 13, cititorul poate modifica pierderea admisă la viteză și urmări cum se schimbă alegerea.

Pentru a trimite ghidul într-un singur fișier, rulează din rădăcina proiectului `node docs/prezentare/exporta-ghid.mjs`. Fișierul rezultat, `RingLab-Ghid-vizual.html`, include toate imaginile și clipurile. Se poate deschide local în browser, fără conexiune la internet. Poți specifica o altă cale de ieșire ca prim argument.

Pentru PDF, alege „Tipărește” în Chrome, apoi „Salvează ca PDF”. Folosește formatul A4, scara de 100%, fundalurile grafice activate și anteturile și subsolurile browserului dezactivate. Fiecare capitol ocupă o pagină. Capturile înlocuiesc clipurile, iar exemplul din capitolul 13 folosește toleranța de 5%.

## Scenariul de lucru

[Varianta de 10 minute](scenariu-10-minute.html) rezervă primele două minute explicației jocului și a configurațiilor. Exemplul cu cele trei variante apare în secțiunea 5. Estimarea inițială este de 9 minute și 55 de secunde la 132 de cuvinte pe minut, inclusiv un minut pentru pauze și demonstrație. Modifică ritmul sau textul pentru a recalcula timpii. Titlurile și indicațiile de timp nu se citesc cu voce tare.

[Scenariul editabil](scenariu-ro.html) începe cu jocul, configurația și cele cinci statistici. Deschide fișierul local în browser și editează direct titlurile sau paragrafele. „Salvează HTML” descarcă o copie editabilă, iar „Text (.txt)” exportă titlurile și textul pentru repetiție. Această versiune de lucru nu are timpi fixați.

Exemplul din secțiunea 13 folosește punctaje ilustrative. Pentru filmare, alege modul echilibrat, viteza pe primul loc cu o toleranță de 5%, accelerația pe al doilea loc cu 0% și „Ignore” pentru restul. Înregistrează rezultatele reale din editor separat de explicația numerică. Aceasta folosește trei perechi de punctaje, în ordinea viteză și accelerație.

| Varianta | Viteză | Accelerație | Decizia în modul echilibrat |
| --- | ---: | ---: | --- |
| A | 60 | 40 | Stabilește maximul de viteză. |
| B | 57 | 45 | Atinge pragul de 57 și câștigă la accelerație. |
| C | 56 | 50 | Este eliminată înainte de a compara accelerațiile. |

## Înregistrarea anterioară

[Textul cu timpi](text-ro.txt) și tabelul de mai jos descriu înregistrarea anterioară, cu turbo și accelerație. Acea versiune a fost filmată înainte de introducerea copiei de rezervă pentru știri.

| Timp | Întrebare | Ce se vede |
| --- | --- | --- |
| 00:00–00:53 | Câtă viteză aș sacrifica pentru o mașină mai ușor de controlat? | Comparația a două configurații și [nevoia jucătorului](figuri/utilizator.png). |
| 00:53–01:38 | Ce poate face un jucător după autentificare? | Intră în cont, exclude din colecție un pilot pe care nu îl deține și verifică dacă are accesoriul Sea Dog Kit. |
| 01:38–02:52 | Cum construiesc o configurație validă pentru Tails? | În editor, fixează pilotul și accesoriul, alege tipul Boost și cere o recomandare în modul echilibrat. Verifică rezultatul, aplică-l și salvează configurația privată. |
| 02:52–03:16 | Se schimbă rezultatul pe apă? | În turul al doilea, schimbă mediul și urmărește [efectele temporare](../scenario-preview-evidence.md). |
| 03:16–03:53 | Ce pot face cu o configurație publică? | Caută „Vector”, votează, adaugă configurația la favorite și creează o copie editabilă prin opțiunea Remix. Originalul rămâne intact. |
| 03:53–04:18 | De ce trei voturi favorabile din trei nu garantează primul loc? | [Clasamentul Wilson](../ranking-qa.md) plasează 40 de voturi favorabile din 41 înaintea celor 3 din 3. |
| 04:18–04:46 | Cum poate un al doilea site să afișeze clasamentul? | [Interfața publică](figuri/api.png) și [arhitectura hexagonală](figuri/hexagon.svg) explică rolul celor două porturi. |
| 04:46–05:12 | Ce se întâmplă dacă Steam nu răspunde? | [Portul de ieșire](figuri/port-stiri.png) și [diagrama de secvență UML](figuri/secventa.svg) prezintă sursa de test, răspunsul normal și eroarea 503. |
| 05:12–05:38 | Ce garantează baza de date? | [Două fragmente din schema PostgreSQL](figuri/baza-de-date.png). Cel mult un vot pentru fiecare pereche de utilizator și configurație. Statistici distincte pentru fiecare versiune. |
| 05:38–06:06 | Ce cod se execută la recomandare? | [Traseul recomandării](figuri/traseu.svg) și [diagrama de clase UML](figuri/clase.svg) arată datele necesare algoritmului. |
| 06:06–07:14 | De ce rămâne în calcul varianta cu 62 de puncte la turbo? | [Pragul de 61,75 puncte](../balanced-auto-builder.md) păstrează 84 dintre cele 144 de combinații. După accelerație și viteză rămân două. Dacă într-un grup maximul posibil ar fi 61, întregul grup ar ieși din calcul. |
| 07:14–08:15 | Cum verific rezultatul și când rămâne incert? | [Comparația cu enumerarea completă](figuri/validare.png) și efectul limitei de calcul. |
| 08:15–08:43 | Ce beneficiu ar trebui măsurat la utilizatori? | Timpul de alegere și capacitatea de a explica un compromis. |

## De la editor la cod

![Traseul unei recomandări pentru Tails](figuri/traseu.svg)

Recomandarea, aplicarea și salvarea sunt trei operații distincte. [Schema generală](figuri/arhitectura.png) arată legătura dintre interfața React, serviciile Java și baza de date. Tabelul urmărește cererea pentru Tails.

| Pas | Unde mă uit | Ce verific |
| --- | --- | --- |
| 1. Cererea | [`calculate()`](../../frontend/src/features/recommendations/useBuildRecommendation.ts) | Editorul trimite versiunea jocului, selecția, piesele fixate și prioritățile prin `POST /api/build-recommendations`. |
| 2. Identitatea | [`BuildRecommendationRestResource`](../../backend/src/main/java/dev/ringlab/adapter/in/rest/build/BuildRecommendationRestResource.java) | Adaptorul citește identitatea din sesiune și apelează portul [`BuildRecommendationUseCase`](../../backend/src/main/java/dev/ringlab/port/in/BuildRecommendationUseCase.java). |
| 3. Datele | [`BuildRecommendationService`](../../backend/src/main/java/dev/ringlab/application/build/BuildRecommendationService.java) | Serviciul încarcă datele versiunii și excluderile jucătorului. Căutarea se desfășoară în memorie, în afara tranzacțiilor de citire. |
| 4. Compatibilitatea | [`RecommendationCandidates`](../../backend/src/main/java/dev/ringlab/domain/build/recommendation/RecommendationCandidates.java) | Cele două moduri de căutare folosesc aceleași opțiuni. Un vehicul de tip Boost are două piese. Pentru accesorii, [`GadgetPlate`](../../backend/src/main/java/dev/ringlab/domain/build/GadgetPlate.java) verifică ambele rânduri de câte trei locuri. |
| 5. Alegerea | [`BuildRecommendationSolver.solve()`](../../backend/src/main/java/dev/ringlab/domain/build/recommendation/BuildRecommendationSolver.java) | Modul [strict](../../backend/src/main/java/dev/ringlab/domain/build/recommendation/StrictRecommendationSearch.java) compară criteriile în ordine. Modul [echilibrat](../../backend/src/main/java/dev/ringlab/domain/build/recommendation/BalancedRecommendationSearch.java) filtrează variantele după câte un prag. |
| 6. Aplicarea | [`apply()`](../../frontend/src/features/recommendations/useBuildRecommendation.ts) | Editorul verifică din nou colecția și schița. Dacă datele s-au schimbat, cere recalcularea. Altfel, [actualizează schița](../../frontend/src/features/recommendations/recommendation.ts). |
| 7. Salvarea | [`saveBuild()`](../../frontend/src/pages/BuildEditor.tsx) | Pentru o configurație nouă, editorul trimite `POST /api/builds`. [Serviciul](../../backend/src/main/java/dev/ringlab/application/build/BuildService.java) verifică datele și apelează portul de persistență. |

**De ce nu ajunge să însumez costurile accesoriilor?** Un accesoriu trebuie să încapă pe un singur rând. Trei accesorii de câte două locuri lasă câte un loc liber pe fiecare rând după primele două alegeri. Ultimul accesoriu nu încape. Accesoriile cu costurile 3, 2 și 1 ocupă aceleași șase locuri și se potrivesc.

## Exemplul din editor

În înregistrarea locală pentru versiunea 1.4.1, pilotul Tails și accesoriul Sea Dog Kit rămân fixe. Vehiculul de tip Boost folosește o parte din față și una din spate. În această sesiune, algoritmul alege partea din față de la Quad Copter și partea din spate de la Jaws Rocket.

| Criteriu | Maxim între opțiunile rămase | Pierdere permisă | Prag | Variante înainte | Variante după |
| --- | ---: | ---: | ---: | ---: | ---: |
| Turbo | 65 | 5% | 61,75 | 144 | 84 |
| Accelerație | 58 | 0% | 58 | 84 | 3 |
| Viteză | 38 | 0% | 38 | 3 | 2 |
| Manevrabilitate | 53 | 0% | 53 | 2 | 2 |
| Putere | 29 | 0% | 29 | 2 | 2 |

Configurația aleasă obține 62 la turbo, peste pragul de 61,75. Dintre cele două variante rămase, algoritmul alege pe baza criteriilor active, în ordinea inițială. Dacă punctajele sunt identice, prima [regulă de departajare](../balanced-auto-builder.md) favorizează varianta cu mai puține modificări. În previzualizare, trecerea pe apă în turul al doilea ridică viteza de la 38 la 58. Efectul depinde de scenariu și se aplică separat de calculul recomandării.

## Arhitectura hexagonală în două exemple

**Un client nou.** Cu [mediul local RingLab](../../README.md) pornit pe portul 5173, rulează din rădăcina proiectului cu Node.js 22 următoarea comandă.

```sh
node docs/prezentare/clasament.mjs
```

Deschide [pagina independentă](http://127.0.0.1:15495/) și compară primele trei poziții cu cele de pe pagina principală. Serverul paginii citește [clasamentul public](../community-top-builds.md) prin `GET /api/community/top-builds`, fără autentificare sau acces la baza de date. Afișează ordinea primită. În RingLab, adaptorul REST apelează portul de intrare. Oprește pagina cu Ctrl+C.

### Întreruperea conexiunii cu Steam

[Diagrama pentru filmare](figuri/stiri.svg) urmărește [serviciul](../../backend/src/main/java/dev/ringlab/application/news/GameNewsService.java) și [contractul comun](../../backend/src/main/java/dev/ringlab/port/out/GameNewsRepository.java). [Testul de integrare](../../backend/src/test/java/dev/ringlab/adapter/out/db/news/GameNewsSnapshotIntegrationTest.java) transmite pe rând cele două adaptoare aceluiași tip de serviciu și compară rezultatele. În aplicație, [adaptorul de comutare](../../backend/src/main/java/dev/ringlab/adapter/out/news/FallbackGameNewsRepository.java) alege sursa pentru fiecare cerere. Scrierea copiei are un contract separat.

Pentru a reporni exemplul pe acest calculator, pornește PostgreSQL din Docker și deschide trei terminale PowerShell în rădăcina acestei ramuri. Exemplul folosește o bază locală separată, creată deja pe acest calculator. Pe un sistem nou, creează mai întâi baza goală `ringlab_news_local_301131e` cu proprietarul local RingLab și generează cheile locale conform [instrucțiunilor proiectului](../../README.md#start-locally).

1. Pornește intermediarul local cu `node docs/prezentare/stiri.mjs`.
2. În al doilea terminal pornește serverul pentru demonstrație.

```powershell
Set-Location backend
$env:DB_URL = 'jdbc:postgresql://localhost:5432/ringlab_news_local_301131e'
$env:STEAM_BASE_URL = 'http://127.0.0.1:15496'
mvn quarkus:dev "-Dquarkus.http.port=8094" "-Ddebug=false"
```

3. În al treilea terminal pornește interfața.

```powershell
Set-Location frontend
$env:RINGLAB_API_TARGET = 'http://127.0.0.1:8094'
npm run dev -- --port 5174
```

Deschide [pagina de control](http://127.0.0.1:15496/). Așteaptă să apară știrile. Apasă „Simulează o întrerupere” și arată mesajul „Saved copy” cu data salvării. Apasă „Restabilește conexiunea” și urmărește revenirea mesajului „From Steam”. Intermediarul răspunde cu HTTP 503 doar la cererea către Steam. RingLab citește copia reală din PostgreSQL și răspunde cu 200. Dacă ambele surse sunt indisponibile, RingLab răspunde cu 503. Prima salvare necesită o conexiune funcțională la Steam.

Pentru filmare fără bara de control, deschide [RingLab](http://127.0.0.1:5174/) separat și reîncarcă pagina după fiecare schimbare. Simularea se limitează la acest server local. Oprește cele trei procese cu Ctrl+C.

## Ce susțin rezultatele

- [Testul de selecție](../../backend/src/test/java/dev/ringlab/domain/build/recommendation/BalancedSolverTest.java) compară algoritmul cu enumerarea completă pe 240 de cataloage mici generate reproductibil, cu două seturi de toleranțe pentru fiecare. Metodele aleg aceeași configurație în toate cele 480 de comparații. Ambele folosesc aceleași reguli de calcul al punctelor, deci testul verifică selecția.
- În [măsurătorile locale din 3 octombrie 2026](../validation.md), pe versiunea 1.4.1, algoritmul a demonstrat că soluția era optimă în 5 din 5 căutări cu accesoriile păstrate. Când a putut schimba și accesoriile nefixate, toate cele cinci căutări au găsit soluții valide și au atins limita de 100 000 de pași. Pentru aceste cazuri, optimalitatea rămâne nedemonstrată.
- Un studiu cu utilizatori ar putea compara aceeași sarcină cu și fără recomandări, alternând ordinea între participanți. Aș măsura timpul până la o alegere validă și aș cere fiecărui participant să explice ce a sacrificat și ce a câștigat. Acest studiu rămâne de făcut.
