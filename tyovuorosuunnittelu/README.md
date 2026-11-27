# Työvuorosuunnittelu – aloitusversio

## Käynnistäminen

1. Pura kansio Laragonin `www`-kansioon.
2. Käynnistä Laragonin Apache.
3. Avaa selaimessa `http://localhost/tyovuorosuunnittelu/`.

Voit myös avata `index.html` suoraan selaimessa, mutta PHP-API-välityspalvelin toimii vain palvelimen kautta.

## Mitä tässä versiossa toimii?

- 21 päivän työvuoronäkymä
- Kuvitteelliset työntekijät ja kaksi osastoa
- Vuorojen lisääminen ja poistaminen
- Tallennus selaimen LocalStorageen
- Päällekkäisyyksien, poissaolojen ja miehitysvajeiden tarkistus
- Yövuoron päättymisen käsittely seuraavalle päivälle

## Rajaukset

- Tämä on projektin aloitusversio, ei valmis työvuorosuunnittelujärjestelmä.
- Työntekijäkohtainen yksi vuoro päivässä on tässä käyttöliittymässä oletus.
- Miehitystarve tarkistetaan vuorokoodin ja vuoron aloituspäivän perusteella.
- AI-rajapinta on vielä kytkemättä.

## Tärkeää API-avaimesta

Älä koskaan lisää API-avainta `app.js`- tai muihin selaimessa näkyviin tiedostoihin. API-kutsu tehdään palvelinpuolen PHP-tiedoston kautta. Älä myöskään palauta API-avainta ZIP-paketissa tai Git-repositoriossa.
