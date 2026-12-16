<?php
declare(strict_types=1);
// Private CLI helper. No cookies, account changes or shared application session.
if (PHP_SAPI !== 'cli') exit(1);
ini_set('display_errors', '0');
ini_set('log_errors', '0');
ini_set('default_socket_timeout', '4');
try {
    $code = dirname(__DIR__) . '/@SHARED_CODE_ROOT@/code';
    require $code . '/common.php';
    require $code . '/settings.php';
    require $code . '/vendor/autoload.php';
    $nonce = trim((string) fgets(STDIN, 67));
    $jwt = trim((string) fgets(STDIN, 3803));
    if (!preg_match('/^[0-9a-f]{64}$/D', $nonce) || strlen($jwt) > 3800) exit(1);
    $id = (new Google\Auth\AccessToken())->verify($jwt, ['audience' => CLIENT]);
    if (is_array($id) && checkedClaims($id, $nonce)
        && hash_equals(OWNER, hash('sha256', strtolower($id['email'])))) exit(23);
} catch (Throwable $e) {}
exit(1);
