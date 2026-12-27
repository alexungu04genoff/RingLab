# RingLab · Ghid vizual de arhitectură

[Deschide PDF-ul cu navigare între pagini](../../output/pdf/RingLab-arhitectura.pdf) · [Editează diagramele în draw.io](RingLab.drawio) · [Deschide imaginea vectorială](RingLab.svg)

![Interfața React, aplicația Quarkus, baza de date și serviciile externe](RingLab.svg)

## Traseu scurt pentru prezentare

**1. Ce problemă rezolvă aplicația?** Într-un joc de curse, alegerea pieselor poate crește viteza în detrimentul accelerației. RingLab îi permite jucătorului să verifice o combinație, să compare alternative și să decidă ce publică.

**5. Cum se ia o decizie?** Pe grafic, A este cea mai rapidă configurație. Dacă jucătorul acceptă o pierdere de 3% din viteză, B rămâne eligibilă și oferă 18 puncte în plus la accelerație. Valorile sunt ipotetice.

**3. Unde se aplică regulile?** Urmărește salvarea până la `BuildService`. Un port descrie ce operație este disponibilă. Un adaptor leagă acea operație de HTTP sau de baza de date. Regulile de compatibilitate pot fi testate independent de ambele.

**4. Ce avantaj aduce separarea?** O întrerupere a serviciului Steam nu schimbă modelul `GameNewsItem`. Ambele adaptoare respectă interfața `GameNewsRepository`. Dacă există o copie salvată, interfața afișează și data ei.

## De la diagramă la cod

În PDF, folosește bara de jos pentru a sări direct la pagina dorită. În editorul draw.io, deschide fișierul local și alege fila corespunzătoare. Formele, textele și conectorii sunt editabili.

| Pagina | Întrebare | Puncte de pornire în proiect |
| --- | --- | --- |
| 1 · Sistem | Cum comunică aplicațiile? | [React](../../frontend/src/main.tsx), [Quarkus](../../backend/src/main/java/dev/ringlab), [arhitectură](../architecture.md) |
| 2 · Interfață | Cum ajunge o acțiune la API? | [Rute](../../frontend/src/app/App.tsx), [pagini](../../frontend/src/pages), [client HTTP](../../frontend/src/shared/api/api.ts) |
| 3 · Hexagon | Cine validează configurația? | [BuildRestResource](../../backend/src/main/java/dev/ringlab/adapter/in/rest/build/BuildRestResource.java), [BuildService](../../backend/src/main/java/dev/ringlab/application/build/BuildService.java), [BuildDraftValidator](../../backend/src/main/java/dev/ringlab/application/build/BuildDraftValidator.java) |
| 4 · Știri | Ce se întâmplă dacă Steam nu răspunde? | [Contract](../../backend/src/main/java/dev/ringlab/port/out/GameNewsRepository.java), [alegerea sursei](../../backend/src/main/java/dev/ringlab/adapter/out/news/FallbackGameNewsRepository.java), [citirea și salvarea copiei](../../backend/src/main/java/dev/ringlab/adapter/out/db/news/GameNewsSnapshotDbAdapter.java) |
| 5 · Recomandări | Ce înseamnă pierderea admisă? | [Algoritm](../../backend/src/main/java/dev/ringlab/domain/build/recommendation/BuildRecommendationSolver.java), [praguri succesive](../balanced-auto-builder.md) |
| 6 · Clasament | Cum se ordonează configurațiile? | [WilsonScore](../../backend/src/main/java/dev/ringlab/domain/build/ranking/WilsonScore.java), [BuildRanking](../../backend/src/main/java/dev/ringlab/domain/build/ranking/BuildRanking.java), [API public](../community-top-builds.md) |
| 7 · Configurații | Ce date aparțin unei configurații? | [Modelul Build](../../backend/src/main/java/dev/ringlab/domain/build/Build.java), [vizibilitate](../build-visibility.md), [migrări SQL](../../backend/src/main/resources/db/migration) |
| 8 · Date și reguli | Cum se leagă statisticile de versiunea jocului? | [Catalog](../../game-data/README.md), [calcule](../../backend/src/main/java/dev/ringlab/domain/gamedata) |
| 9 · Operare | Cum se separă livrarea de import? | [Fluxuri GitHub](../../.github/workflows), [Docker Compose](../../compose.production.yaml), [Caddy](../../frontend/Caddyfile), [comparație Registry](../registry-comparison.md) |
| 10 · Cod | Ce clasă implementează fiecare operație? | [Adaptoare de intrare](../../backend/src/main/java/dev/ringlab/adapter/in), [interfețe](../../backend/src/main/java/dev/ringlab/port/in), [implementări](../../backend/src/main/java/dev/ringlab/application) |

## Cum se citesc exemplele

- Pagina 3 arată ordinea apelurilor la rulare. În cod, serviciul depinde de interfața din `port/out`, iar adaptorul de persistență o implementează.
- Pagina 4 urmărește o cerere care folosește copia locală. Liniile întrerupte reprezintă răspunsuri. O listă goală primită cu succes de la Steam rămâne goală și păstrează copia anterioară.
- Pagina 6 folosește voturile din mediul local la momentul realizării diagramei. Procentele sunt limitele inferioare ale intervalelor Wilson la un nivel de încredere de 95%. Clasamentul folosește valorile înainte de rotunjire.
- Paginile 7 și 8 prezintă cele 27 de tabele ale aplicației din schema Flyway V38, cu o selecție de coloane și relații. `0..1` înseamnă cel mult o asociere, iar `0..N` permite mai multe sau niciuna.
- Pagina 10 identifică o intrare reprezentativă pentru fiecare dintre cele 19 interfețe `*UseCase`. De exemplu, `NewsRefreshJob` apelează același serviciu ca `NewsRestResource`.

Fișierul `.drawio` este sursa editabilă. După modificări, verifică și actualizează PDF-ul și imaginea SVG. [Atlasul Mermaid](../architecture-atlas.md) documentează în detaliu o versiune anterioară a backendului.
