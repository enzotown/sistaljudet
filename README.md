# Byt sista ljudet

Kotten visar ett ord i bild och säger det: **mus**. Under bilden står ordet med det sista
ljudet i en egen ruta, och i bricklådan ligger brickor med sista ljud. Barnet drar en bricka
till ordets slut och hör ett helt nytt ord bli till: **mus → mur → mun**.

Sista ljudet hörs svagare än det första, så det är nästa steg efter *Vänd på ordet* (första
ljudet). Bara några brickor bildar riktiga ord; `k` + `mu` blir `muk`, och appen säger vänligt
att det inte blev något ord. Ingen förlust, ingen tidspress, inga minuspoäng.

## Familjerna

| stam | ord |
| --- | --- |
| mu- | mus, mur, mun |
| bo- | bok, bom, boj |
| ka- | kaj, kam |

Åtta ord i tre familjer, sedan fest där alla ord kan tryckas på och höras igen.

## Filer

- `index.html` — skal, iPad-metataggar, manifest, og-bild
- `app.js` — allt spel: canvas, ljud (WebAudio), röst, drag och släpp, testkrok `window.__sl`
- `kotten.js` — figuren (KOTTEN.drawAtFeet)
- `ljud/` — 20 färdiga röstfiler från Shipholm + `lines.js` (mening → fil)
- `sw.js` — cache-first, `kotten-sistaljudet-v1`

## AI

Innehållet (ord, bilder, repliker) skrevs av AI när spelet byggdes och ligger färdigt i
`app.js`. Inget skickas till AI när barnet spelar, inget barns data lämnar enheten och barnet
kan inte få ett oväntat svar.