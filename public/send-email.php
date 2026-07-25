<?php

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Metoda nu este permisa.']);
    exit;
}

$name = clean_text($_POST['name'] ?? '');
$email = clean_email($_POST['email'] ?? '');
$phone = clean_text($_POST['phone'] ?? '');
$projectType = clean_text($_POST['projectType'] ?? '');
$message = trim((string) ($_POST['message'] ?? ''));
$website = trim((string) ($_POST['website'] ?? ''));

if ($website !== '') {
    echo json_encode(['success' => true]);
    exit;
}

if ($name === '' || $email === '' || $message === '') {
    http_response_code(400);
    echo json_encode(['error' => 'Completeaza numele, emailul si mesajul.']);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['error' => 'Adresa de email nu este valida.']);
    exit;
}

if (strlen($message) > 10000) {
    http_response_code(400);
    echo json_encode(['error' => 'Mesajul este prea lung.']);
    exit;
}

$to = 'contact@aerdigital.ro';
$subject = 'Mesaj nou AerDigital.ro' . ($projectType !== '' ? ' - ' . $projectType : '');

$body = implode("\n", [
    'Mesaj nou de pe AerDigital.ro',
    '',
    'Nume: ' . $name,
    'Email: ' . $email,
    'Telefon: ' . ($phone !== '' ? $phone : '-'),
    'Tip proiect: ' . ($projectType !== '' ? $projectType : '-'),
    '',
    'Mesaj:',
    clean_message($message),
    '',
    'Trimis la: ' . date('Y-m-d H:i:s'),
]);

$headers = [
    'From: AerDigital <noreply@aerdigital.ro>',
    'Reply-To: ' . $email,
    'Content-Type: text/plain; charset=UTF-8',
    'X-Mailer: PHP/' . phpversion(),
];

if (mail($to, $subject, $body, implode("\r\n", $headers))) {
    echo json_encode(['success' => true, 'message' => 'Mesaj trimis cu succes.']);
    exit;
}

http_response_code(500);
echo json_encode(['error' => 'Mesajul nu a putut fi trimis momentan.']);

function clean_text($value)
{
    $text = trim((string) $value);
    $text = preg_replace('/[\r\n]+/', ' ', $text) ?? '';
    return function_exists('mb_substr') ? mb_substr($text, 0, 200) : substr($text, 0, 200);
}

function clean_email($value)
{
    $email = trim((string) $value);
    $email = preg_replace('/[\r\n]+/', '', $email) ?? '';
    return substr($email, 0, 254);
}

function clean_message($value)
{
    $message = strip_tags($value);
    return trim($message);
}
