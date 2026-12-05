<?php
declare(strict_types=1);

/**
 * CapZone Studio PHP 8.1 + MariaDB SQL Bootstrap
 * Loads environment secrets safely from .env and auto-provisions SQL tables.
 */

function cz_load_env(string $baseDir): array {
    $env = [];
    $envPath = $baseDir . DIRECTORY_SEPARATOR . '.env';
    if (is_file($envPath) && is_readable($envPath)) {
        $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (is_array($lines)) {
            foreach ($lines as $rawLine) {
                $line = trim($rawLine);
                if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) {
                    continue;
                }
                [$k, $v] = explode('=', $line, 2);
                $k = trim($k);
                $v = trim($v, " \t\n\r\0\x0B\"'");
                if ($k !== '') {
                    $env[$k] = $v;
                }
            }
        }
    }
    return $env;
}

function cz_env(string $key, string $default = ''): string {
    static $loaded = null;
    if ($loaded === null) {
        $loaded = cz_load_env(dirname(__DIR__));
    }
    $val = getenv($key);
    if ($val !== false && $val !== '') {
        return (string)$val;
    }
    return $loaded[$key] ?? $default;
}

function cz_db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $host = cz_env('CZ_DB_HOST', '127.0.0.1');
    $name = cz_env('CZ_DB_NAME', 'capzone_db');
    $user = cz_env('CZ_DB_USER', 'capzone_app');
    $pass = cz_env('CZ_DB_PASS', '');

    $dsn = "mysql:host={$host};dbname={$name};charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    cz_ensure_schema($pdo);
    return $pdo;
}

function cz_ensure_schema(PDO $pdo): void {
    static $initialized = false;
    if ($initialized) {
        return;
    }
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            email VARCHAR(190) NOT NULL UNIQUE,
            name VARCHAR(160) NOT NULL DEFAULT '',
            photo_url TEXT NULL,
            auth_provider VARCHAR(32) NOT NULL DEFAULT 'google',
            gemini_api_key TEXT NULL,
            gemini_key_valid TINYINT(1) NOT NULL DEFAULT 0,
            srt_count INT NOT NULL DEFAULT 0,
            translate_count INT NOT NULL DEFAULT 0,
            api_requests_today INT NOT NULL DEFAULT 0,
            api_requests_total INT NOT NULL DEFAULT 0,
            tokens_used_today BIGINT NOT NULL DEFAULT 0,
            tokens_used_total BIGINT NOT NULL DEFAULT 0,
            free_daily_limit INT NOT NULL DEFAULT 1000,
            last_quota_status VARCHAR(64) NOT NULL DEFAULT 'ready',
            last_quota_reset DATE NOT NULL,
            active TINYINT(1) NOT NULL DEFAULT 1,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS srt_jobs (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            user_email VARCHAR(190) NOT NULL,
            job_type VARCHAR(32) NOT NULL,
            title VARCHAR(255) NOT NULL DEFAULT '',
            source_lang VARCHAR(32) NOT NULL DEFAULT 'auto',
            target_lang VARCHAR(32) NOT NULL DEFAULT 'Sinhala',
            blocks_count INT NOT NULL DEFAULT 0,
            duration_sec INT NOT NULL DEFAULT 0,
            api_requests_used INT NOT NULL DEFAULT 0,
            tokens_used INT NOT NULL DEFAULT 0,
            model_used VARCHAR(64) NOT NULL DEFAULT '',
            created_at DATETIME NOT NULL,
            INDEX idx_jobs_email_created (user_email, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");
    $initialized = true;
}

function cz_mask_key(?string $key): string {
    $k = trim((string)$key);
    if ($k === '') {
        return '';
    }
    $len = strlen($k);
    if ($len <= 10) {
        return substr($k, 0, 2) . str_repeat('•', max(4, $len - 4)) . substr($k, -2);
    }
    return substr($k, 0, 7) . '••••••••' . substr($k, -4);
}

function cz_reset_daily_if_needed(PDO $pdo, string $email): void {
    $today = date('Y-m-d');
    $stmt = $pdo->prepare("
        UPDATE users
        SET api_requests_today = 0, tokens_used_today = 0, last_quota_status = 'ready', last_quota_reset = ?
        WHERE email = ? AND last_quota_reset < ?
    ");
    $stmt->execute([$today, $email, $today]);
}

function cz_sanitize_user(array $row): array {
    $key = trim((string)($row['gemini_api_key'] ?? ''));
    $dailyLimit = max(1, (int)($row['free_daily_limit'] ?? 1000));
    $reqToday = max(0, (int)($row['api_requests_today'] ?? 0));
    $remaining = max(0, $dailyLimit - $reqToday);
    $pct = min(100, (int)round(($reqToday / $dailyLimit) * 100));

    return [
        'id' => (int)$row['id'],
        'email' => (string)$row['email'],
        'name' => (string)$row['name'],
        'photo_url' => (string)($row['photo_url'] ?? ''),
        'auth_provider' => (string)($row['auth_provider'] ?? 'google'),
        'has_api_key' => ($key !== ''),
        'api_key_masked' => cz_mask_key($key),
        'gemini_key_valid' => ((int)($row['gemini_key_valid'] ?? 0) === 1) && ($key !== ''),
        'srt_count' => (int)($row['srt_count'] ?? 0),
        'translate_count' => (int)($row['translate_count'] ?? 0),
        'api_requests_today' => $reqToday,
        'api_requests_total' => (int)($row['api_requests_total'] ?? 0),
        'tokens_used_today' => (int)($row['tokens_used_today'] ?? 0),
        'tokens_used_total' => (int)($row['tokens_used_total'] ?? 0),
        'free_daily_limit' => $dailyLimit,
        'free_remaining_today' => $remaining,
        'free_used_percent' => $pct,
        'last_quota_status' => (string)($row['last_quota_status'] ?? 'ready'),
        'last_quota_reset' => (string)($row['last_quota_reset'] ?? date('Y-m-d')),
        'active' => ((int)($row['active'] ?? 1) === 1),
        'created_at' => (string)($row['created_at'] ?? ''),
        'updated_at' => (string)($row['updated_at'] ?? ''),
    ];
}

function cz_verify_gemini_key_live(string $apiKey): array {
    $clean = trim($apiKey);
    if (strlen($clean) < 20 || preg_match('/\s/', $clean)) {
        return ['valid' => false, 'revoked' => true, 'code' => 400, 'error' => 'Gemini API Key format is invalid.'];
    }
    $url = 'https://generativelanguage.googleapis.com/v1beta/models?key=' . rawurlencode($clean) . '&pageSize=100';
    $respHeaders = [];
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_HEADERFUNCTION => function ($chObj, $headerLine) use (&$respHeaders) {
            $len = strlen($headerLine);
            $parts = explode(':', $headerLine, 2);
            if (count($parts) === 2) {
                $hName = strtolower(trim($parts[0]));
                $hVal = trim($parts[1]);
                if (strpos($hName, 'ratelimit') !== false || strpos($hName, 'quota') !== false || $hName === 'retry-after') {
                    $respHeaders[$hName] = $hVal;
                }
            }
            return $len;
        },
    ]);
    $resp = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($resp === false || $httpCode === 0) {
        return ['valid' => false, 'revoked' => false, 'network_error' => true, 'code' => 502, 'error' => 'Unable to reach Gemini API (' . $curlErr . ').'];
    }
    $decoded = json_decode((string)$resp, true);
    if ($httpCode >= 200 && $httpCode < 300 && is_array($decoded) && !empty($decoded['models'])) {
        $modelNames = [];
        foreach ($decoded['models'] as $m) {
            if (!empty($m['name'])) {
                $shortName = preg_replace('#^models/#', '', (string)$m['name']);
                if (strpos($shortName, 'gemini') !== false) {
                    $modelNames[] = $shortName;
                }
            }
        }
        return [
            'valid' => true,
            'revoked' => false,
            'code' => $httpCode,
            'model_count' => count($decoded['models']),
            'gemini_models_count' => count($modelNames),
            'active_models_sample' => array_slice($modelNames, 0, 6),
            'rate_limit_headers' => $respHeaders,
            'checked_at' => gmdate('Y-m-d\TH:i:s\Z'),
        ];
    }

    $msg = (string)($decoded['error']['message'] ?? ('Gemini API rejected key (HTTP ' . $httpCode . ').'));
    $statusStr = strtoupper((string)($decoded['error']['status'] ?? ''));
    $reasonStr = '';
    if (!empty($decoded['error']['details']) && is_array($decoded['error']['details'])) {
        foreach ($decoded['error']['details'] as $det) {
            if (!empty($det['reason'])) {
                $reasonStr = strtoupper((string)$det['reason']);
                break;
            }
        }
    }
    $isRevoked = in_array($httpCode, [400, 401, 403], true)
        || in_array($statusStr, ['INVALID_ARGUMENT', 'UNAUTHENTICATED', 'PERMISSION_DENIED'], true)
        || in_array($reasonStr, ['API_KEY_INVALID', 'API_KEY_SERVICE_BLOCKED', 'CONSUMER_SUSPENDED', 'CONSUMER_INVALID'], true)
        || stripos($msg, 'API key not valid') !== false
        || stripos($msg, 'expired') !== false;

    return [
        'valid' => false,
        'revoked' => $isRevoked,
        'code' => $httpCode,
        'status' => $statusStr,
        'reason' => $reasonStr,
        'rate_limit_headers' => $respHeaders,
        'error' => $msg,
        'checked_at' => gmdate('Y-m-d\TH:i:s\Z'),
    ];
}
