<?php
// API-välityspalvelimen runko. API-avainta ei koskaan sijoiteta JavaScriptiin.
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'POST-pyyntö vaaditaan.']);
    exit;
}

$apiKey = getenv('AI_API_KEY');
if (!$apiKey) {
    http_response_code(503);
    echo json_encode(['error' => 'AI_API_KEY-ympäristömuuttuja puuttuu palvelimelta.']);
    exit;
}

// API-kutsun toteutus lisätään, kun palveluntarjoaja (OpenAI/Anthropic) on valittu.
http_response_code(501);
echo json_encode(['error' => 'API-palveluntarjoajan integraatio on vielä toteuttamatta.']);
