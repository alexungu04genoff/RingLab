# RingLab · Prezentarea lucrării de licență

Un jucător găsește o configurație populară, dar îi lipsesc două piese. Ce poate folosi din colecția lui dacă vrea să păstreze pilotul preferat și acceptă să piardă cel mult 5% la turbo?

Întrebarea lucrării este cum putem verifica dacă recomandarea respectă ordinea priorităților și toleranțele jucătorului când timpul de calcul este limitat. Jocul de curse oferă un studiu de caz cu restricții de compatibilitate, date care se schimbă între versiuni și multe combinații posibile.

## Traseul prezentării

[Textul integral](text-ro.txt) este împărțit în 20 de secțiuni de câte 30 de secunde. Pentru repetiție, urmărește câte o întrebare la fiecare pas.

| Timp | Întrebare | Ce se vede |
| --- | --- | --- |
| 00:00–01:00 | Câtă viteză aș sacrifica pentru o mașină mai ușor de controlat? | Comparația a două configurații și [nevoia jucătorului](figuri/utilizator.png). |
| 01:00–02:00 | Ce poate face un jucător după autentificare? | Intră în cont, exclude din colecție un pilot pe care nu îl deține și verifică dacă are accesoriul Sea Dog Kit. |
| 02:00–03:30 | Cum construiesc o configurație validă pentru Tails? | În editor, fixează pilotul și accesoriul, alege tipul Boost și cere o recomandare în modul echilibrat. Verifică rezultatul, aplică-l și salvează configurația privată. |
| 03:30–04:00 | Se schimbă rezultatul pe apă? | În turul al doilea, schimbă mediul și urmărește [efectele temporare](../scenario-preview-evidence.md). |
| 04:00–05:00 | Ce pot face cu o configurație publică? | Caută „Vector”, votează, adaugă configurația la favorite și creează o copie editabilă prin opțiunea Remix. Originalul rămâne intact. |
| 05:00–05:30 | De ce trei voturi favorabile din trei nu garantează primul loc? | [Clasamentul Wilson](../ranking-qa.md) plasează 40 de voturi favorabile din 41 înaintea celor 3 din 3. |
| 05:30–06:00 | Ce cod se execută la recomandare? | [Fluxul unei cereri](figuri/arhitectura.png) și [diagrama de clase UML](figuri/clase.svg) arată datele necesare algoritmului. |
| 06:00–06:30 | Cum poate un al doilea site să afișeze clasamentul? | [Interfața publică](figuri/api.png) și [arhitectura hexagonală](figuri/hexagon.svg) explică rolul celor două porturi. |
| 06:30–07:00 | Ce se întâmplă dacă Steam nu răspunde? | [Portul de ieșire](figuri/port-stiri.png) și [diagrama de secvență UML](figuri/secventa.svg) prezintă sursa de test, răspunsul normal și eroarea 503. |
| 07:00–07:30 | Ce garantează baza de date? | [Două fragmente din schema PostgreSQL](figuri/baza-de-date.png). Cel mult un vot pentru fiecare pereche de utilizator și configurație. Statistici distincte pentru fiecare versiune. |
| 07:30–08:30 | Cum se schimbă alegerea când accept o pierdere mică? | [Cinci variante](figuri/algoritm.png) și [calculul pragurilor](../balanced-auto-builder.md). Un grup cu cel mult 70 + 24 de puncte poate fi eliminat dacă pragul este 95. |
| 08:30–09:30 | Cum verific rezultatul și când rămâne incert? | [Comparația cu enumerarea completă](figuri/validare.png) și efectul limitei de calcul. |
| 09:30–10:00 | Ce beneficiu ar trebui măsurat la utilizatori? | Timpul de alegere și capacitatea de a explica un compromis. |

## Exemplul din editor

În înregistrarea locală pentru versiunea 1.4.1, pilotul Tails și accesoriul Sea Dog Kit rămân fixe. Vehiculul de tip Boost folosește o parte din față și una din spate. În această sesiune, algoritmul alege partea din față de la Quad Copter și partea din spate de la Jaws Rocket.

| Criteriu | Maxim între opțiunile rămase | Pierdere permisă | Prag | Variante înainte | Variante după |
| --- | ---: | ---: | ---: | ---: | ---: |
| Turbo | 65 | 5% | 61,75 | 144 | 84 |
| Accelerație | 58 | 0% | 58 | 84 | 3 |
| Viteză | 38 | 0% | 38 | 3 | 2 |
| Manevrabilitate | 53 | 0% | 53 | 2 | 2 |
| Putere | 29 | 0% | 29 | 2 | 2 |

Configurația aleasă obține 62 la turbo, peste pragul de 61,75. La egalitate, algoritmul aplică regulile de departajare din [specificația modului echilibrat](../balanced-auto-builder.md). În previzualizare, trecerea pe apă în turul al doilea ridică viteza de la 38 la 58. Efectul depinde de scenariu și se aplică separat de calculul recomandării.

## Arhitectura hexagonală în două exemple

**Un client nou.** Cu [mediul local RingLab](../../README.md) pornit pe portul 5173, rulează din rădăcina proiectului cu Node.js 22 următoarea comandă.

```sh
node docs/prezentare/clasament.mjs
```

Deschide [pagina independentă](http://127.0.0.1:15495/) și compară primele trei poziții cu cele de pe pagina principală. Serverul paginii citește [clasamentul public](../community-top-builds.md) prin `GET /api/community/top-builds`, fără autentificare sau acces la baza de date. Afișează ordinea primită. În RingLab, adaptorul REST apelează portul de intrare. Clasamentul se bazează pe voturi. Oprește pagina cu Ctrl+C.

**O sursă nouă.** În [testul serviciului de știri](../../backend/src/test/java/dev/ringlab/application/news/GameNewsServiceTest.java), o implementare în memorie preia rolul adaptorului Steam prin portul de ieșire `GameNewsRepository`. Serviciul rămâne același. Dacă Steam nu răspunde, aplicația semnalează indisponibilitatea știrilor. Pentru trecerea automată la alt furnizor ar trebui implementate un adaptor și o regulă de comutare.

## Ce susțin rezultatele

- [Testul de selecție](../../backend/src/test/java/dev/ringlab/domain/build/recommendation/BalancedSolverTest.java) compară algoritmul cu enumerarea completă pe 240 de cataloage mici generate reproductibil, cu două seturi de toleranțe pentru fiecare. Metodele aleg aceeași configurație în toate cele 480 de comparații. Ambele folosesc aceleași reguli de calcul al punctelor, deci testul verifică selecția.
- În [măsurătorile locale din 3 octombrie 2026](../validation.md), pe versiunea 1.4.1, algoritmul a demonstrat că soluția era optimă în 5 din 5 căutări cu accesoriile păstrate. Când a putut schimba și accesoriile nefixate, toate cele cinci căutări au găsit soluții valide și au atins limita de 100 000 de pași. Pentru aceste cazuri, optimalitatea rămâne nedemonstrată.
- Un studiu cu utilizatori ar putea compara aceeași sarcină cu și fără recomandări, alternând ordinea între participanți. Aș măsura timpul până la o alegere validă și aș cere fiecărui participant să explice ce a sacrificat și ce a câștigat. Acest studiu rămâne de făcut.

## Refactorizări de evaluat după prezentare

1. În [BuildResponseAssembler](../../backend/src/main/java/dev/ringlab/adapter/in/rest/build/BuildResponseAssembler.java), măsoară numărul de interogări SQL pentru o pagină de rezultate. Dacă apar citiri repetate, încarcă în lot autorii, piloții, piesele, accesoriile și versiunile. Păstrează ordinea și verificarea accesului la configurațiile din care provin variantele derivate.
2. În [BuildDetails](../../frontend/src/pages/BuildDetails.tsx), separă votarea de copierea configurației. Reține adresa paginii înainte de a cere statisticile. Testează schimbarea paginii în timpul cererii, inclusiv cazul unei configurații devenite private.
3. În [ScenarioPreview](../../frontend/src/features/stats/ScenarioPreview.tsx), separă încărcarea catalogului de reguli de afișarea comenzilor și verifică dacă pagina poate reutiliza datele deja încărcate. Păstrează anularea cererilor, reîncercarea după eroare și diferența dintre o valoare necunoscută și zero.
