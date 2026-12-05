<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$route = preg_replace('#^/php-api#', '', $uriPath);
if ($route === '' || $route === false) {
    $route = '/';
}

function cz_json_out(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function cz_read_json_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function cz_require_internal(): void {
    $secret = cz_env('CZ_INTERNAL_SECRET', '');
    $hdr = $_SERVER['HTTP_X_CAPZONE_INTERNAL'] ?? '';
    if ($secret === '' || !hash_equals($secret, (string)$hdr)) {
        cz_json_out(403, ['success' => false, 'error' => 'Forbidden internal endpoint']);
    }
}

try {
    if ($method === 'GET' && $route === '/health') {
        $pdo = cz_db();
        $row = $pdo->query('SELECT COUNT(*) AS users_cnt FROM users')->fetch();
        cz_json_out(200, [
            'success' => true,
            'service' => 'CapZone PHP + MariaDB API',
            'php' => PHP_VERSION,
            'users' => (int)($row['users_cnt'] ?? 0),
        ]);
    }

    if ($method === 'POST' && $route === '/auth-google') {
        $data = cz_read_json_body();
        $email = strtolower(trim((string)($data['email'] ?? '')));
        $name = trim((string)($data['name'] ?? ($data['displayName'] ?? '')));
        $photo = trim((string)($data['photoUrl'] ?? ($data['photoURL'] ?? '')));
        $provider = strtolower(trim((string)($data['provider'] ?? 'google')));

        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            cz_json_out(400, ['success' => false, 'error' => 'වලංගු Gmail ගිණුමක් අවශ්‍යයි.']);
        }
        if ($provider !== 'google') {
            cz_json_out(403, ['success' => false, 'error' => 'මෙහිදී Google (Gmail) හරහා පමණක් පිවිසිය හැක.']);
        }
        if ($name === '') {
            $name = explode('@', $email)[0];
        }

        $pdo = cz_db();
        $now = date('Y-m-d H:i:s');
        $today = date('Y-m-d');

        // Seed srt_count from legacy users_db.json if migrating existing user cleanly
        $seedSrt = 0;
        $legacyFile = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'users_db.json';
        if (is_file($legacyFile)) {
            $legacyMap = json_decode((string)file_get_contents($legacyFile), true);
            if (is_array($legacyMap) && isset($legacyMap[$email]) && is_array($legacyMap[$email])) {
                $seedSrt = max(0, (int)($legacyMap[$email]['srt_count'] ?? 0));
            }
        }

        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $existing = $stmt->fetch();

        if (!$existing) {
            $ins = $pdo->prepare("
                INSERT INTO users
                    (email, name, photo_url, auth_provider, srt_count, last_quota_reset, created_at, updated_at)
                VALUES
                    (?, ?, ?, 'google', ?, ?, ?, ?)
            ");
            $ins->execute([$email, $name, $photo, $seedSrt, $today, $now, $now]);
        } else {
            if ((int)$existing['active'] === 0) {
                cz_json_out(403, ['success' => false, 'active' => false, 'error' => 'ඔබගේ ගිණුම අක්‍රිය කර ඇත.']);
            }
            $upd = $pdo->prepare("
                UPDATE users
                SET name = COALESCE(NULLIF(?, ''), name),
                    photo_url = COALESCE(NULLIF(?, ''), photo_url),
                    auth_provider = 'google',
                    updated_at = ?
                WHERE email = ?
            ");
            $upd->execute([$name, $photo, $now, $email]);
        }

        cz_reset_daily_if_needed($pdo, $email);
        $stmt->execute([$email]);
        $userRow = $stmt->fetch();

        cz_json_out(200, [
            'success' => true,
            'user' => cz_sanitize_user($userRow),
        ]);
    }

    if ($method === 'GET' && $route === '/profile') {
        $email = strtolower(trim((string)($_GET['email'] ?? '')));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            cz_json_out(400, ['success' => false, 'error' => 'Valid email is required']);
        }
        $pdo = cz_db();
        cz_reset_daily_if_needed($pdo, $email);

        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $userRow = $stmt->fetch();
        if (!$userRow) {
            cz_json_out(404, ['success' => false, 'error' => 'User profile not found']);
        }

        $jobsStmt = $pdo->prepare('SELECT id, job_type, title, source_lang, target_lang, blocks_count, duration_sec, api_requests_used, tokens_used, model_used, created_at FROM srt_jobs WHERE user_email = ? ORDER BY id DESC LIMIT 15');
        $jobsStmt->execute([$email]);
        $jobs = $jobsStmt->fetchAll();

        cz_json_out(200, [
            'success' => true,
            'user' => cz_sanitize_user($userRow),
            'jobs' => $jobs,
        ]);
    }

    if ($method === 'POST' && $route === '/save-api-key') {
        $data = cz_read_json_body();
        $email = strtolower(trim((string)($data['email'] ?? '')));
        $apiKey = trim((string)($data['api_key'] ?? ''));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            cz_json_out(400, ['success' => false, 'error' => 'වලංගු Gmail ගිණුමක් අවශ්‍යයි.']);
        }

        $pdo = cz_db();
        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $userRow = $stmt->fetch();
        if (!$userRow) {
            cz_json_out(404, ['success' => false, 'error' => 'පළමුව ඔබගේ Gmail ගිණුමෙන් පිවිසෙන්න.']);
        }

        $now = date('Y-m-d H:i:s');
        if ($apiKey === '') {
            $upd = $pdo->prepare("UPDATE users SET gemini_api_key = '', gemini_key_valid = 0, last_quota_status = 'missing_key', updated_at = ? WHERE email = ?");
            $upd->execute([$now, $email]);
            $stmt->execute([$email]);
            cz_json_out(200, ['success' => true, 'removed' => true, 'user' => cz_sanitize_user($stmt->fetch())]);
        }

        $check = cz_verify_gemini_key_live($apiKey);
        if (!$check['valid']) {
            cz_json_out(400, [
                'success' => false,
                'error' => 'Gemini API Key එක වලංගු නැත: ' . ($check['error'] ?? 'Verification failed'),
            ]);
        }

        $upd = $pdo->prepare("UPDATE users SET gemini_api_key = ?, gemini_key_valid = 1, last_quota_status = 'ready', updated_at = ? WHERE email = ?");
        $upd->execute([$apiKey, $now, $email]);
        $stmt->execute([$email]);
        cz_json_out(200, [
            'success' => true,
            'verified' => true,
            'model_count' => (int)($check['model_count'] ?? 0),
            'user' => cz_sanitize_user($stmt->fetch()),
        ]);
    }

    if ($method === 'POST' && $route === '/delete-job') {
        $data = cz_read_json_body();
        $email = strtolower(trim((string)($data['email'] ?? '')));
        $jobId = (int)($data['job_id'] ?? 0);
        if ($email === '' || $jobId <= 0) {
            cz_json_out(400, ['success' => false, 'error' => 'email and job_id required']);
        }
        $pdo = cz_db();
        $del = $pdo->prepare('DELETE FROM srt_jobs WHERE id = ? AND user_email = ?');
        $del->execute([$jobId, $email]);
        cz_json_out(200, ['success' => true, 'deleted' => $del->rowCount()]);
    }

    if ($method === 'POST' && $route === '/internal/get-user-key') {
        cz_require_internal();
        $data = cz_read_json_body();
        $email = strtolower(trim((string)($data['email'] ?? '')));
        if ($email === '') {
            cz_json_out(400, ['success' => false, 'error' => 'email required']);
        }
        $pdo = cz_db();
        cz_reset_daily_if_needed($pdo, $email);
        $stmt = $pdo->prepare('SELECT email, gemini_api_key, gemini_key_valid, active, api_requests_today, free_daily_limit FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        if (!$row) {
            cz_json_out(404, ['success' => false, 'error' => 'User not found']);
        }
        cz_json_out(200, [
            'success' => true,
            'active' => ((int)$row['active'] === 1),
            'gemini_api_key' => (string)($row['gemini_api_key'] ?? ''),
            'has_api_key' => (trim((string)($row['gemini_api_key'] ?? '')) !== ''),
            'api_requests_today' => (int)$row['api_requests_today'],
            'free_daily_limit' => (int)$row['free_daily_limit'],
        ]);
    }

    if ($method === 'POST' && $route === '/internal/record-usage') {
        cz_require_internal();
        $data = cz_read_json_body();
        $email = strtolower(trim((string)($data['email'] ?? '')));
        if ($email === '') {
            cz_json_out(400, ['success' => false, 'error' => 'email required']);
        }
        $jobType = substr(trim((string)($data['job_type'] ?? 'srt_generate')), 0, 32);
        $title = substr(trim((string)($data['title'] ?? 'Subtitles')), 0, 250);
        $srcLang = substr(trim((string)($data['source_lang'] ?? 'auto')), 0, 32);
        $tgtLang = substr(trim((string)($data['target_lang'] ?? 'Sinhala')), 0, 32);
        $blocks = max(0, (int)($data['blocks_count'] ?? 0));
        $durSec = max(0, (int)($data['duration_sec'] ?? 0));
        $apiReqs = max(0, (int)($data['api_requests_used'] ?? 0));
        $tokens = max(0, (int)($data['tokens_used'] ?? 0));
        $modelUsed = substr(trim((string)($data['model_used'] ?? '')), 0, 64);
        $quotaStatus = substr(trim((string)($data['quota_status'] ?? 'ready')), 0, 64);
        $incSrt = ($jobType === 'srt_generate') ? 1 : 0;
        $incTr = ($jobType === 'srt_translate') ? 1 : 0;

        $pdo = cz_db();
        cz_reset_daily_if_needed($pdo, $email);
        $now = date('Y-m-d H:i:s');

        $upd = $pdo->prepare("
            UPDATE users
            SET srt_count = srt_count + ?,
                translate_count = translate_count + ?,
                api_requests_today = api_requests_today + ?,
                api_requests_total = api_requests_total + ?,
                tokens_used_today = tokens_used_today + ?,
                tokens_used_total = tokens_used_total + ?,
                last_quota_status = ?,
                updated_at = ?
            WHERE email = ?
        ");
        $upd->execute([$incSrt, $incTr, $apiReqs, $apiReqs, $tokens, $tokens, $quotaStatus, $now, $email]);

        $ins = $pdo->prepare("
            INSERT INTO srt_jobs
                (user_email, job_type, title, source_lang, target_lang, blocks_count, duration_sec, api_requests_used, tokens_used, model_used, created_at)
            VALUES
                (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $ins->execute([$email, $jobType, $title, $srcLang, $tgtLang, $blocks, $durSec, $apiReqs, $tokens, $modelUsed, $now]);

        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $row = $stmt->fetch();
        cz_json_out(200, [
            'success' => true,
            'user' => $row ? cz_sanitize_user($row) : null,
        ]);
    }

    cz_json_out(404, ['success' => false, 'error' => 'Endpoint not found']);
} catch (Throwable $e) {
    cz_json_out(500, ['success' => false, 'error' => 'Database error: ' . $e->getMessage()]);
}
