# Toiminnalliset vaatimukset

## Henkilöstö
- REQ-EMP-01: Sovelluksessa on 14 työntekijää.
- REQ-EMP-02: Jokaisella työntekijällä on yksilöllinen tunniste.
- REQ-EMP-03: Työntekijälle voidaan määritellä yksi tai useampi osaamisalue.
- REQ-EMP-04: Työntekijä voi kuulua normaalisti yhteen osastoon, vaikka hänellä olisi osaamista molemmista.
- REQ-EMP-05: Työntekijän poissaolo voidaan kirjata päivämäärävälinä.

## Osastot ja osaaminen
- REQ-DEP-06: Kummassakin osastossa on oltava vähintään neljä työntekijää käytettävissä jokaisena suunniteltuna työpäivänä. Sama työntekijä voidaan laskea vain yhden osaston miehitykseen samana päivänä.
- REQ-DEP-01: Osastot ovat Sisäinen kehitys ja Verkkokauppa.
- REQ-DEP-02: Viidellä työntekijällä on vain sisäisen kehityksen osaaminen.
- REQ-DEP-03: Kuudella työntekijällä on vain verkkokaupan osaaminen.
- REQ-DEP-04: Kolme työntekijää hallitsee molemmat osaamisalueet.
- REQ-DEP-05: Henkilöstötarve määritellään osastoittain ja tarvittaessa osaamisvaatimuksittain.

## Työajat ja työvuorot
- REQ-SHIFT-01: Suunnittelun perusjakso on 21 päivää.
- REQ-SHIFT-02: Työpäivän pituus on joustava, 7–9 tuntia.
- REQ-SHIFT-03: Työvuoroille määritellään alkamis- ja päättymisajat.
- REQ-SHIFT-04: Sovellus tunnistaa työntekijän päällekkäiset työvuorot ja varaukset.
- REQ-SHIFT-05: Sovellus näyttää työntekijän suunnitellut työajat ja varaukset.
- REQ-SHIFT-06: Työaikalainsäädännön ja lepoaikojen tarkistus lisätään vasta, kun tarkat säännöt on määritelty.

## Projektit
- REQ-PROJ-01: Käyttäjä voi luoda projektin, jolla on nimi, alkamis- ja päättymispäivä.
- REQ-PROJ-02: Projektille voidaan määritellä tarvittavat osaamisalueet.
- REQ-PROJ-03: Projektille voidaan määritellä päivittäinen tai ajanjaksokohtainen henkilöstötarve.
- REQ-PROJ-04: Työntekijä voidaan varata projektiin kokopäiväisesti määritellyksi ajaksi.
- REQ-PROJ-05: Kokopäiväinen projektivaraus estää työntekijän laskemisen normaalin osastotyön kapasiteettiin samalle ajalle.
- REQ-PROJ-06: Sovellus tunnistaa päällekkäiset projektivaraukset ja työvuorot.

## Poissaolot ja uudelleensuunnittelu
- REQ-ABS-01: Poissaolo voidaan lisätä työntekijälle päivämäärävälinä.
- REQ-ABS-02: Poissaolo vähentää työntekijän käytettävissä olevaa kapasiteettia.
- REQ-ABS-03: Sovellus tunnistaa poissaolon aiheuttaman henkilöstö- tai osaamisvajeen.
- REQ-AI-01: Tekoäly voi ehdottaa korvaavaa työntekijää poissaolon vuoksi.
- REQ-AI-02: Tekoälyn tulee huomioida korvaavan työntekijän osaaminen ja nykyiset varaukset.
- REQ-AI-03: Tekoäly ei saa aiheuttaa huomaamatta henkilöstövajausta toiselle osastolle.
- REQ-AI-04: Tekoäly palauttaa muutosehdotuksen ja perustelut.
- REQ-AI-05: Käyttäjä hyväksyy tai hylkää ehdotuksen ennen käyttöönottoa.

## Tallennus ja tietoturva
- REQ-DATA-01: Prototyypin tiedot tallennetaan LocalStorageen.
- REQ-SEC-01: OpenAI API -avain säilytetään palvelinpuolella, ei selaimessa.
- REQ-SEC-02: API-avainta ei tallenneta GitHubiin tai palautettavaan ZIP-pakettiin.

## Ei-toiminnalliset vaatimukset
- Sovelluksen tulee olla ymmärrettävä ja helppokäyttöinen.
- Ristiriidat ja virheelliset ehdotukset näytetään käyttäjälle.
- Tekoälyn tuottama suunnitelma tarkistetaan ennen hyväksymistä.
- Keskeiset toiminnot testataan dokumentoiduilla testitapauksilla.
