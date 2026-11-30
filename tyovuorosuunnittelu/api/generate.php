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
foreach (['dates','departments','employees','absences','projects','existingAssignments','overtime'] as $field)
    if (!isset($input[$field]) || !is_array($input[$field])) $input[$field] = [];
$instructions = <<<'PROMPT'
Olet työvuorosuunnittelun avustaja. Laadi kokonainen ehdotus annetulle 21 päivän jaksolle.
Palauta vain JSON muodossa:
{"assignments":[{"employeeId":1,"date":"YYYY-MM-DD","segments":[{"departmentId":"internal","start":"08:00","end":"16:00"}]}],"unfilled":[{"departmentId":"internal","date":"YYYY-MM-DD","start":"08:00","end":"16:00","missing":1,"reason":"..."}],"notes":[]}
Säännöt:
- Normaali työpäivä on arkipäivisin yhteensä 8 tuntia ajalla 08:00–16:00. Jaa työntekijän päivä useaan peräkkäiseen segmenttiin vain, jos vaihto osastolta toiselle auttaa suunnitelmaa.
- Jokaiselle käytettävissä olevalle työntekijälle pitää olla yksi assignments-rivi joka arkipäivälle. Jätä pois päivät, jolloin henkilöllä on poissaolo tai kokopäiväinen projektivaraus.
- Segmenttien pitää olla 08:00–16:00 välillä, kestää positiivisen ajan, olla päällekkäisyydettömiä ja yhdessä kattaa 8 tuntia.
- H12 on pomo, H13 ja H14 ovat tiiminvetäjiä. Heidän jokainen työpäivänsä merkitään yhtenä 08:00–16:00 jaksona osastolle "shared" (Yhteiset tehtävät). Älä jaa heidän päiviään tuntisegmenteiksi tai kohdista heitä osastoihin.
- Pomo ja tiiminvetäjät auttavat päivän aikana sisäistä kehitystä tai verkkokauppaa tarpeen mukaan, mutta tätä ei aikatauluteta eikä lasketa varsinaisten osastojen miehitykseen.
- Osastojen "internal" ja "ecommerce" miehityksen pitää olla vähintään 4 työntekijää samanaikaisesti jokaisena työpäivän kellonaikana. Laske henkilö vain hänen työjaksojensa varsinaiselle osastolle. "shared"-päiviä ei lasketa kummankaan miehitykseen.
- Käytä vain annettuja työntekijöitä ja osastoja. Älä anna henkilölle useaa assignments-riviä samalle päivälle. Älä sijoita työntekijää poissaoloon tai projektiaikaan.
- Projektit ovat kokopäiväisiä. Ylityöt kertyvät vapaaksi suhteella 1:1; älä ehdota palkanlaskentaa.
- Tasaa osastot niin, että minimimiehitys täyttyy. Jos se ei onnistu, kerro vajaus unfilled-listassa.
- Käyttäjä tarkastaa ja hyväksyy ehdotuksen. Älä väitä sen tallentuneen.
PROMPT;
$body = [
    'model' => getenv('OPENAI_MODEL') ?: 'gpt-6.2-astra',
    'instructions' => $instructions,
    'input' => "Suunnittelutiedot JSON-muodossa:\n" . json_encode($input, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    'max_output_tokens' => 16000,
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
if (!is_array($proposal) || !isset($proposal['assignments']) || !is_array($proposal['assignments']))
    respond(502, ['error' => 'AI ei palauttanut kelvollista JSON-ehdotusta.']);
respond(200, ['assignments' => $proposal['assignments'], 'unfilled' => $proposal['unfilled'] ?? [], 'notes' => $proposal['notes'] ?? []]);
