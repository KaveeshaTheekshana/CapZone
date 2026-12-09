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

function cz_probe_gemini_generation_live(string $cleanKey, string $targetModel, bool $forceProbe = false): array {
    $cacheFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'cz_gemini_probe_' . hash('sha256', $cleanKey . '|' . $targetModel) . '.json';
    if (!$forceProbe && is_file($cacheFile)) {
        $age = time() - (int)@filemtime($cacheFile);
        if ($age >= 0 && $age <= 120) {
            $cached = json_decode((string)@file_get_contents($cacheFile), true);
            if (is_array($cached) && isset($cached['checked_at'])) {
                $cached['cached'] = true;
                return $cached;
            }
        }
    }

    $genUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' . rawurlencode($targetModel) . ':generateContent?key=' . rawurlencode($cleanKey);
    $payload = json_encode([
        'contents' => [['parts' => [['text' => 'OK']]]],
        'generationConfig' => ['maxOutputTokens' => 1, 'temperature' => 0],
    ]);
    $genHeaders = [];
    $ch = curl_init($genUrl);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_HEADERFUNCTION => function ($chObj, $headerLine) use (&$genHeaders) {
            $len = strlen($headerLine);
            $parts = explode(':', $headerLine, 2);
            if (count($parts) === 2) {
                $hName = strtolower(trim($parts[0]));
                $hVal = trim($parts[1]);
                if (
                    strpos($hName, 'ratelimit') !== false
                    || strpos($hName, 'quota') !== false
                    || strpos($hName, 'gemini') !== false
                    || $hName === 'retry-after'
                ) {
                    $genHeaders[$hName] = $hVal;
                }
            }
            return $len;
        },
    ]);
    $resp = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    $nowUtc = gmdate('Y-m-d\TH:i:s\Z');
    if ($resp === false || $httpCode === 0) {
        return [
            'probed' => false,
            'generation_ok' => false,
            'http_status' => 502,
            'error' => 'Live probe network error (' . $curlErr . ').',
            'checked_at' => $nowUtc,
        ];
    }

    $dec = json_decode((string)$resp, true);
    $serviceTier = strtolower(trim((string)($dec['usageMetadata']['serviceTier'] ?? ($genHeaders['x-gemini-service-tier'] ?? ''))));
    $out = [
        'probed' => true,
        'cached' => false,
        'target_model' => $targetModel,
        'http_status' => $httpCode,
        'service_tier' => $serviceTier,
        'rate_limit_headers' => $genHeaders,
        'checked_at' => $nowUtc,
    ];

    if ($httpCode >= 200 && $httpCode < 300 && is_array($dec)) {
        $out['generation_ok'] = true;
        $out['rate_limited'] = false;
        $out['probe_tokens_used'] = (int)($dec['usageMetadata']['totalTokenCount'] ?? 1);
    } elseif ($httpCode === 429) {
        $out['generation_ok'] = false;
        $out['rate_limited'] = true;
        $out['error'] = (string)($dec['error']['message'] ?? 'Google Gemini quota/rate limit reached (HTTP 429).');
        if (!empty($dec['error']['details']) && is_array($dec['error']['details'])) {
            foreach ($dec['error']['details'] as $det) {
                if (!empty($det['violations']) && is_array($det['violations'])) {
                    $v = $det['violations'][0] ?? [];
                    if (!empty($v['quotaMetric'])) $out['quota_metric'] = (string)$v['quotaMetric'];
                    if (!empty($v['quotaId'])) $out['quota_id'] = (string)$v['quotaId'];
                    if (isset($v['quotaValue'])) $out['quota_value'] = (string)$v['quotaValue'];
                }
                if (!empty($det['retryDelay'])) {
                    $out['retry_delay'] = (string)$det['retryDelay'];
                }
            }
        }
        if ($out['service_tier'] === '' && !empty($out['quota_id']) && stripos($out['quota_id'], 'free') !== false) {
            $out['service_tier'] = 'free';
        }
    } else {
        $out['generation_ok'] = false;
        $out['rate_limited'] = false;
        $out['error'] = (string)($dec['error']['message'] ?? ('Generation check HTTP ' . $httpCode));
    }

    @file_put_contents($cacheFile, json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    return $out;
}

function cz_verify_gemini_key_live(string $apiKey, bool $probeLimit = false, bool $forceProbe = false): array {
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
                if (
                    strpos($hName, 'ratelimit') !== false
                    || strpos($hName, 'quota') !== false
                    || strpos($hName, 'gemini') !== false
                    || $hName === 'retry-after'
                ) {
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
        $modelMetaMap = [];
        foreach ($decoded['models'] as $m) {
            if (!empty($m['name'])) {
                $shortName = preg_replace('#^models/#', '', (string)$m['name']);
                if (strpos($shortName, 'gemini') !== false) {
                    $modelNames[] = $shortName;
                    $modelMetaMap[$shortName] = [
                        'display_name' => (string)($m['displayName'] ?? $shortName),
                        'version' => (string)($m['version'] ?? ''),
                        'input_token_limit' => (int)($m['inputTokenLimit'] ?? 0),
                        'output_token_limit' => (int)($m['outputTokenLimit'] ?? 0),
                    ];
                }
            }
        }
        $targetModel = 'gemini-3-flash-preview';
        if (!isset($modelMetaMap[$targetModel])) {
            $targetModel = isset($modelMetaMap['gemini-2.5-flash']) ? 'gemini-2.5-flash' : ($modelNames[0] ?? 'gemini-3-flash-preview');
        }
        $targetMeta = $modelMetaMap[$targetModel] ?? ['display_name' => $targetModel, 'version' => '', 'input_token_limit' => 0, 'output_token_limit' => 0];

        $result = [
            'valid' => true,
            'revoked' => false,
            'code' => $httpCode,
            'model_count' => count($decoded['models']),
            'gemini_models_count' => count($modelNames),
            'active_models_sample' => array_slice($modelNames, 0, 6),
            'target_model' => $targetModel,
            'target_model_display' => $targetMeta['display_name'],
            'input_token_limit' => (int)$targetMeta['input_token_limit'],
            'output_token_limit' => (int)$targetMeta['output_token_limit'],
            'rate_limit_headers' => $respHeaders,
            'checked_at' => gmdate('Y-m-d\TH:i:s\Z'),
        ];

        if ($probeLimit) {
            $probe = cz_probe_gemini_generation_live($clean, $targetModel, $forceProbe);
            $result['probe'] = $probe;
            if (!empty($probe['service_tier'])) {
                $result['service_tier'] = $probe['service_tier'];
            }
            if (!empty($probe['rate_limit_headers'])) {
                $result['rate_limit_headers'] = array_merge($respHeaders, $probe['rate_limit_headers']);
            }
            $result['generation_ok'] = (bool)($probe['generation_ok'] ?? false);
            $result['generation_http_status'] = (int)($probe['http_status'] ?? $httpCode);
            $result['rate_limited'] = (bool)($probe['rate_limited'] ?? false);
            if (!empty($probe['error'])) $result['generation_error'] = $probe['error'];
            if (isset($probe['quota_value'])) $result['quota_value'] = $probe['quota_value'];
            if (!empty($probe['quota_metric'])) $result['quota_metric'] = $probe['quota_metric'];
            if (!empty($probe['quota_id'])) $result['quota_id'] = $probe['quota_id'];
            if (!empty($probe['retry_delay'])) $result['retry_delay'] = $probe['retry_delay'];
            if (!empty($probe['checked_at'])) $result['checked_at'] = $probe['checked_at'];
        }
        return $result;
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
