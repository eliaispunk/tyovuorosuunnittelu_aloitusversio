# Projektisuunnitelma

## 1. Projektin kuvaus

Projektissa suunnitellaan selainpohjainen henkilöstö- ja työvuorosuunnittelusovellus kuvitteelliselle ohjelmistoyritykselle. Yrityksessä on kaksi osaamisaluetta: sisäinen kehitys ja verkkokauppa. Henkilöstöä on 14, ja kolmella työntekijällä on osaaminen molemmilta alueilta.

Sovellus tukee 21 päivän työvuorosuunnittelujaksoja ja erillisiä asiakasprojekteja. Tekoälyn tehtävänä on auttaa työvoiman kohdentamisessa, työvuoroehdotusten muodostamisessa ja muuttuneeseen tilanteeseen reagoimisessa.

## 2. Ratkaistava ongelma

Työntekijöiden työajan suunnittelu vaikeutuu, kun yrityksellä on samanaikaisesti ylläpidettävänä useita palveluita ja käynnissä erillisiä asiakasprojekteja. Osa työntekijöistä hallitsee vain yhden osaamisalueen, kun taas osa voi työskennellä molemmilla alueilla. Projektitiimiin siirretty työntekijä ei ole samaan aikaan käytettävissä normaalissa osastotyössä.

Äkillinen poissaolo voi aiheuttaa osaamisvajeen projektissa tai normaalissa toiminnassa. Tavoitteena on auttaa suunnittelijaa havaitsemaan vaikutukset ja muodostamaan toteuttamiskelpoinen korvaava suunnitelma.

## 3. Tavoitteet

- Hallita 14 työntekijän tietoja ja osaamisalueita.
- Mallintaa kaksi osastoa: sisäinen kehitys ja verkkokauppa.
- Suunnitella työvuoroja 21 päivän jaksoissa.
- Tukea joustavia 7–9 tunnin työpäiviä.
- Kirjata poissaolot.
- Määritellä osastojen ja projektien henkilöstö- ja osaamistarpeet.
- Varmistaa vähintään neljän työntekijän päivittäinen miehitys kummassakin osastossa.
- Varata työntekijöitä kokopäiväisesti määräaikaisiin projekteihin.
- Tunnistaa päällekkäiset varaukset ja osaamis- tai henkilöstövajeet.
- Pyytää tekoälyltä suunnitelma ja muutosehdotuksia.
- Vaadita käyttäjän hyväksyntä ennen ehdotusten käyttöönottoa.

## 4. Käyttäjä

Sovelluksen ensisijainen käyttäjä on ohjelmistoyrityksen työvuoroista ja henkilöstöresursseista vastaava henkilö.

## 5. Työaikaperiaatteet

Työpäivän pituus on joustava 7–9 tuntia. Projektitiimiin valittu työntekijä varataan projektiin kokopäiväisesti sovituksi ajaksi. Projektivarauksen aikana työntekijää ei lasketa normaalin osastotyön kapasiteettiin.

Työpäivien sijoittumista viikonpäiville, lepoaikoja, enimmäistyöaikoja, ylityötä ja mahdollisia työehtosopimuksen sääntöjä ei ole vielä määritelty. Niitä ei saa olettaa tai väittää automaattisesti tarkistetuiksi ennen erillistä määrittelyä.

## 6. Tekoälyn rooli

Tekoäly voi ehdottaa työntekijöiden ja työvuorojen sijoittelua, huomioida osaamisalueet ja poissaolot, huomioida projektivaraukset ja normaalin osastotyön tarpeet, ehdottaa korvaavaa työntekijää sekä selittää muutosten vaikutuksia.

Tekoäly ei saa itsenäisesti vahvistaa työvuoromuutoksia. Se tuottaa ehdotuksen, jonka käyttäjä tarkistaa ja hyväksyy.

## 7. Teknologiat ja työkalut

HTML, CSS ja JavaScript; LocalStorage; PHP; OpenAI API; Visual Studio Code; Git ja GitHub; Laragon.

## 8. Viiden päivän toteutuksen vaiheistus

**Päivä 1 – Suunnittelu:** yrityksen toimintamalli, vaatimukset, tietorakenne ja dokumentaatio.

**Päivä 2 – Perustoiminnot:** työntekijät, osaamisalueet, osastot, 21 päivän näkymä ja tallennus.

**Päivä 3 – Säännöt:** poissaolot, projektivaraukset, päällekkäisyydet ja henkilöstötarpeiden tarkistus.

**Päivä 4 – Tekoäly:** suunnitelman muodostaminen ja muuttuneen tilanteen uudelleensuunnitteluehdotus.

**Päivä 5 – Testaus:** testitapaukset, korjaukset, dokumentointi ja esittely.

Aikataulu on prototyypin tavoite. Jos aika ei riitä kaikkiin ominaisuuksiin, ensin toteutetaan luotettava perussuunnittelu ja tärkeimmät tarkistukset.

## 9. Rajaukset

Prototyyppi ei ole tuotantokäyttöön tarkoitettu henkilöstöjärjestelmä. Se ei tässä vaiheessa takaa työehtosopimusten tai kaikkien työaikalain vaatimusten täyttymistä. Tekoälyn ehdotukset tarkistetaan aina sääntöpohjaisilla validoinneilla ja käyttäjän hyväksynnällä.
