<?php
header('Content-Type: application/json; charset=utf-8');
function respond(int $status, array $body): void {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(405, ['error' => 'Vain POST-pyynnöt sallitaan.']);
$key = getenv('OPENAI_API_KEY');
if (!$key) respond(503, ['error' => 'OPENAI_API_KEY-ympäristömuuttuja puuttuu.']);
$raw = file_get_contents('php://input');
if (strlen($raw) > 300000) respond(413, ['error' => 'Pyyntö on liian suuri.']);
$input = json_decode($raw, true);
if (!is_array($input)) respond(400, ['error' => 'Virheellinen JSON-pyyntö.']);
foreach (['dates','departments','employees','absences','projects','existingAssignments'] as $field)
    if (!isset($input[$field]) || !is_array($input[$field])) $input[$field] = [];
$isProjectTeam = ($input['mode'] ?? '') === 'project-team';
if ($isProjectTeam) {
    if (!isset($input['project']) || !is_array($input['project']))
        respond(400, ['error' => 'Projektin tiedot puuttuvat.']);
    foreach (['name','description','start','end'] as $field)
        if (!isset($input['project'][$field]) || !is_string($input['project'][$field]) || trim($input['project'][$field]) === '')
            respond(400, ['error' => 'Täytä projektin nimi, kuvaus ja päivämäärät.']);
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $input['project']['start']) ||
        !preg_match('/^\d{4}-\d{2}-\d{2}$/', $input['project']['end']) ||
        $input['project']['end'] < $input['project']['start'])
        respond(400, ['error' => 'Projektin päivämäärät eivät ole kelvolliset.']);
}
if ($isProjectTeam) {
    $instructions = <<<'PROMPT'
Olet projektitiimin suunnittelun avustaja. Ehdota projektin kuvaukseen sopivia nykyisiä työntekijöitä.
Palauta vain JSON muodossa:
{"team":[{"employeeId":1,"reason":"Lyhyt perustelu osaamisen ja projektin tarpeen perusteella."}],"notes":["Huomio käyttäjälle."]}
Säännöt:
- Käytä vain annettuja työntekijöitä. Käytä employees.skills-kentän erikoistumisia osaamisen ensisijaisena lähteenä ja departments-jäsenyyksiä henkilön osastokelpoisuutena; role täydentää arviota. Älä keksi työntekijöille taitoja, joita tiedoissa ei ole.
- Suosittele jokaista tiimin jäsentä erikseen ja perustele hänen sopivuutensa projektin kuvaukseen.
- Projektitiimin jäsenet ovat kokopäiväisesti projektissa jokaisena arkipäivänä projektin alkamis- ja päättymispäivän välillä. Heitä ei lasketa osastojen normaaliin miehitykseen.
- Älä ehdota työntekijää, jolla on projektiin osuva poissaolo tai toinen projektivaraus.
- Ehdotetun tiimin jälkeen Sisäisessä kehityksessä, Verkkokaupassa ja Yhteisissä tehtävissä pitää jäädä vähintään 4, 4 ja 1 työntekijää vastaavasti jokaisena arkipäivän työaikana. Jos ehdotus rikkoisi miehitystä, jätä pois henkilöitä tai palauta tyhjä tiimi ja selitä vajaus notes-kentässä.
- Huomioi existingAssignments-työvuorot päivittäin ja niiden kellonajat. Näkyvän työvuorojakson ulkopuolisille päiville, joille työvuoroa ei ole annettu, käytä työntekijän oletusosastoa; H12–H14:n oletus on shared.
- Palauta tiimissä vain työntekijät, joiden valinta on perusteltu. Älä palauta työvuorolistaa tai muuta JSON-rakennetta.
- AI ainoastaan ehdottaa. Älä väitä projektin tallentuneen.
PROMPT;
} else {
    $instructions = <<<'PROMPT'
Olet työvuorosuunnittelun avustaja. Laadi kokonainen ehdotus annetulle 21 päivän jaksolle.
Palauta vain JSON muodossa:
{"assignments":[{"employeeId":1,"date":"YYYY-MM-DD","segments":[{"departmentId":"internal","start":"08:00","end":"16:00"}]}],"unfilled":[{"departmentId":"internal","date":"YYYY-MM-DD","start":"08:00","end":"16:00","missing":1,"reason":"..."}],"notes":[]}
Säännöt:
- Normaali työpäivä on arkipäivisin yhteensä 8 tuntia ajalla 08:00–16:00. Jaa työntekijän päivä useaan peräkkäiseen segmenttiin vain, jos vaihto osastolta toiselle auttaa suunnitelmaa.
- Sijoita työntekijä vain osastolle, johon hänellä on departments-kelpoisuus. Henkilö, jonka ainoa kelpoisuus on Asiakaspalvelu, sijoitetaan Asiakaspalveluun.
- Jokaiselle käytettävissä olevalle työntekijälle pitää olla yksi assignments-rivi joka arkipäivälle. Jätä pois päivät, jolloin henkilöllä on poissaolo tai kokopäiväinen projektivaraus.
- Segmenttien pitää olla 08:00–16:00 välillä, kestää positiivisen ajan, olla päällekkäisyydettömiä ja yhdessä kattaa 8 tuntia.
- H12 on pomo, H13 ja H14 ovat tiiminvetäjiä. Heidän oletusosastonsa on "shared" (Yhteiset tehtävät). Jos sisäisen kehityksen tai verkkokaupan miehitys muuten alittaisi vähimmäismäärän, voit sijoittaa heidät koko työpäiväksi kyseiseen osastoon heidän kelpoisuuksiensa mukaisesti. Merkitse heidän päivänsä aina yhtenä 08:00–16:00 jaksona äläkä jaa päivää osastojen kesken.
- Vähimmäismiehitys on Sisäinen kehitys 3, Verkkokauppa 4 ja Yhteiset tehtävät 1 samanaikaisesti jokaisena työpäivän kellonaikana. Laske henkilö vain sen osaston miehitykseen, jolle hänen työjaksonsa on merkitty.
- Käytä vain annettuja työntekijöitä ja osastoja. Älä anna henkilölle useaa assignments-riviä samalle päivälle. Älä sijoita työntekijää poissaoloon tai projektiaikaan.
- Projektit ovat kokopäiväisiä.
- Tasaa osastot niin, että minimimiehitys täyttyy. Jos se ei onnistu, kerro vajaus unfilled-listassa.
- Käyttäjä tarkastaa ja hyväksyy ehdotuksen. Älä väitä sen tallentuneen.
PROMPT;
}
$body = [
    'model' => getenv('OPENAI_MODEL') ?: 'gpt-6.2-astra',
    'instructions' => $instructions,
    'input' => "Suunnittelutiedot JSON-muodossa:\n" . json_encode($input, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    'max_output_tokens' => $isProjectTeam ? 5000 : 16000,
];
$ch = curl_init('https://api.openai.com/v1/responses');
curl_setopt_array($ch, [
    CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $key],
    CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE), CURLOPT_TIMEOUT => 90,
]);
$response = curl_exec($ch); $error = curl_error($ch); $status = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
if ($response === false) respond(502, ['error' => 'OpenAI-yhteys epäonnistui: ' . $error]);
$result = json_decode($response, true);
if ($status < 200 || $status >= 300) respond($status, ['error' => $result['error']['message'] ?? 'OpenAI API -virhe.']);
$text = '';
foreach ($result['output'] ?? [] as $item) if (($item['type'] ?? '') === 'message')
    foreach ($item['content'] ?? [] as $content) if (($content['type'] ?? '') === 'output_text') $text .= $content['text'] ?? '';
$proposal = json_decode(trim($text), true);
if ($isProjectTeam) {
    if (!is_array($proposal) || !isset($proposal['team']) || !is_array($proposal['team']))
        respond(502, ['error' => 'AI ei palauttanut kelvollista projektitiimiä.']);
    respond(200, ['team' => $proposal['team'], 'notes' => $proposal['notes'] ?? []]);
}
if (!is_array($proposal) || !isset($proposal['assignments']) || !is_array($proposal['assignments']))
    respond(502, ['error' => 'AI ei palauttanut kelvollista JSON-ehdotusta.']);
respond(200, ['assignments' => $proposal['assignments'], 'unfilled' => $proposal['unfilled'] ?? [], 'notes' => $proposal['notes'] ?? []]);
