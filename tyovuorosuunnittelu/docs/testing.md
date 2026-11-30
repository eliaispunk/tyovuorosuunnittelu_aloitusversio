# Tarkistetut toiminnot

| Tarkistus | Tulos |
|---|---|
| JavaScriptin syntaksitarkistus (`node --check`) | Läpäisty |
| PHP:n syntaksitarkistus (`php -l`) | Läpäisty |
| Neljä sisäisen kehityksen ja neljä verkkokaupan työntekijää samanaikaisesti | Läpäisty: 1.12.2026 ei ilmoitettu vajausta |
| Osastotyö sairauspoissaolon aikana | Läpäisty: deterministinen validointi ilmoitti virheen |
| Osastotyö projektivarauksen aikana | Läpäisty: deterministinen validointi ilmoitti virheen |

Nämä tarkistukset tehtiin lokaalisti selainympäristön kevytmockilla. AI-palvelun kutsua ei tehty (vaatii palvelimen ja API-avaimen), eikä käyttöliittymää tarkistettu manuaalisesti selaimessa.
