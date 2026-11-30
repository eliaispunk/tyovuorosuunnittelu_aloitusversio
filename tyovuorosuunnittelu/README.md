# Työvuorosuunnittelu

Kevyt aikataulutuksen prototyyppi ohjelmistoyrityksen kahdelle osastolle. Nykyinen toteutus kattaa 21 päivän kalenterin, kiinteät 08:00–16:00 työpäivät, poissaolot, kokopäiväiset projektivaraukset, ylityösaldojen 1:1 kertymisen ja käyttäjän hyväksymät AI-ehdotukset. Työntekijä- ja osastodata säilyy tiedostossa `js/data.js`.

## Käynnistäminen

1. Avaa projekti VS Codessa.
2. Käynnistä Laragonin Apache ja sijoita projektikansio tarvittaessa `www`-hakemistoon.
3. Avaa sovellus selaimessa esimerkiksi osoitteesta `http://localhost/tyovuorosuunnittelu/`.
4. Selaimen `localStorage` tallentaa aikataulutiedot kyseiselle selaimelle. Aiemman v2-tallennuksen työvuorot muunnetaan normaaliksi 08–16 työksi ja vanhat vapaapäivämerkinnät vapaiksi.

AI-ehdotuksia varten aseta `OPENAI_API_KEY` Apache/PHP-palvelimen ympäristömuuttujaksi. Valinnainen `OPENAI_MODEL` asettaa käytettävän mallin. Avainta ei pidä lisätä selaimen JavaScriptiin tai versionhallintaan.

## Toiminnot ja säännöt

- Kalenterissa näkyy 21 peräkkäistä päivää. Normaalityö kirjataan maanantaista perjantaihin 08:00–16:00.
- Miehitys tarkistetaan samanaikaisesti vähintään neljäksi työntekijäksi kummassakin osastossa. Moniosaaja lasketaan vain sille osastolle, jolle hänet on kyseisenä päivänä kirjattu.
- Sairauspoissaolo ja vapaapäivä ovat päivämäärävälejä. Vapaapäivä käyttää 8 tuntia kutakin arkipäivää kohden; ylityötunnit kertyvät saldoksi suhteella 1:1.
- Projektivaraus sitoo työntekijän kokopäiväisesti valitulle aikavälille eikä häntä lasketa osastomiehitykseen.
- AI palauttaa ehdotuksen. Käyttäjän hyväksyntä tallentaa sen vasta determinististen tarkistusten jälkeen.

Tietoja ei synkronoida palvelimelle. Prototyyppi ei sisällä henkilöstöhallintaa tai palkanlaskentaa.
