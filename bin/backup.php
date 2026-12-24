<?php
declare(strict_types=1);

namespace Rona\Backup;

use PDO;
use RuntimeException;
use Throwable;

if (PHP_SAPI !== 'cli' || PHP_OS_FAMILY !== 'Windows') {
    exit(1);
}

const MYSQL = 'C:/Program Files/MySQL/MySQL Server 8.0';
const SOURCE = 'mysql:host=127.0.0.1;port=33861;dbname=rona;charset=utf8mb4';
const TEST_PORT = 33862;
const WORK = __DIR__ . '/../storage/backups';

function check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function process(array $arguments, string $input = 'NUL')
{
    // Children receive neither the application password nor any personal PHP configuration.
    $env = getenv();
    unset($env['RONA_DB_PASS'], $env['MYSQL_PWD'], $env['MYSQL_HOST'], $env['MYSQL_TCP_PORT']);
    $null = ['file', 'NUL', 'w'];
    $proc = proc_open($arguments, [['file', $input, 'r'], $null, $null], $pipes, null, $env,
        ['bypass_shell' => true, 'create_new_console' => false]);
    check(is_resource($proc), 'Program pendukung tidak dapat dijalankan.');
    return $proc;
}

function run(array $args, string $failure, string $input = 'NUL'): void
{
    check(proc_close(process($args, $input)) === 0, $failure);
}

function protect(string $mode, string $source, string $target): void
{
    run(['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File',
        __DIR__ . '/protect-dump.ps1', '-Action', $mode, '-Source', $source, '-Destination', $target],
        'Windows tidak dapat memproses cadangan. Gunakan akun Windows yang membuatnya.');
}

function clientArgs(string $temp, string $password, string $user, int $port): array
{
    check((bool) preg_match('/^[0-9a-f]{48}$/D', $password), 'Kredensial MySQL khusus Rona tidak tersedia.');
    $file = "$temp/client.cnf";
    $contents = "[client]\npassword=$password\n";
    check(file_put_contents($file, $contents) === strlen($contents), 'Konfigurasi sementara tidak dapat dibuat.');
    return ["--defaults-file=$file", '--protocol=TCP', '--host=127.0.0.1', "--port=$port", "--user=$user"];
}

function validateDirectory(PDO $db, string $required): void
{
    $actual = realpath($db->query('SELECT @@datadir')->fetchColumn());
    check($actual !== false && strcasecmp($actual, (string) realpath($required)) === 0, 'Direktori data MySQL tidak sesuai.');
}

/** A deterministic count and digest of every application table. No account data is printed. */
function fingerprint(PDO $db): array
{
    $db->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    $db->exec('SET TRANSACTION READ ONLY');
    $db->beginTransaction();
    try {
        $tables = $db->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
        sort($tables, SORT_STRING);
        check(in_array('versions', $tables, true) && in_array('staff', $tables, true), 'Skema Rona tidak lengkap.');
        $hash = hash_init('sha256');
        foreach ($tables as $table) {
            check((bool) preg_match('/^[a-z0-9_]+$/D', $table), 'Nama tabel di luar skema Rona.');
            $keys = $db->query("SHOW KEYS FROM $table WHERE Key_name = 'PRIMARY'")->fetchAll(PDO::FETCH_ASSOC);
            $names = array_column($keys, 'Column_name');
            check(count($names) > 0 && preg_match('/^[a-z0-9_]+$/D', implode('', $names)) === 1, 'Kunci utama tidak dikenali.');
            $ordering = implode(',', $names);
            hash_update($hash, $table . "\n");
            $rows = $db->query("SELECT * FROM $table ORDER BY $ordering");
            while (($row = $rows->fetch(PDO::FETCH_ASSOC)) !== false) {
                hash_update($hash, json_encode($row, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE) . "\n");
            }
        }
        return ['tables' => count($tables), 'content' => hash_final($hash)];
    } finally {
        $db->rollBack();
    }
}

function makeDump(string $tmp): string
{
    check(getenv('RONA_DSN') === SOURCE && getenv('RONA_DB_USER') === 'rona_app',
        'Jalankan skrip MySQL Rona pada jendela PowerShell yang sama terlebih dahulu.');
    $pass = (string) getenv('RONA_DB_PASS');
    $live = new PDO(SOURCE, 'rona_app', $pass);
    validateDirectory($live, __DIR__ . '/../storage/mysql/data');
    $summary = fingerprint($live);
    $options = clientArgs($tmp, $pass, 'rona_app', 33861);
    $sql = "$tmp/dump.sql";
    run([MYSQL . '/bin/mysqldump.exe', ...$options,
        '--single-transaction', '--quick', '--no-tablespaces', '--set-gtid-purged=OFF', '--skip-triggers',
        '--skip-add-drop-table', '--skip-add-locks', '--skip-disable-keys', '--skip-lock-tables', '--hex-blob',
        '--column-statistics=0', '--default-character-set=utf8mb4', "--result-file=$sql", 'rona'],
        'mysqldump gagal. Pastikan server aktif dan kredensial sesuai.');
    check(is_file($sql) && filesize($sql) > 0, 'Cadangan kosong.');
    check(fingerprint($live) === $summary, 'Basis data berubah selama pencadangan. Ulangi saat tidak ada perubahan.');
    $stamp = 'rona-' . gmdate('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.rona';
    $target = WORK . '/' . $stamp;
    protect('Protect', $sql, "$tmp/archive");
    $summary['sha256'] = hash_file('sha256', "$tmp/archive");
    $summary['createdUtc'] = gmdate('c');
    $json = json_encode($summary, JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
    check(file_put_contents("$tmp/meta", $json) === strlen($json), 'Metadata tidak dapat ditulis.');
    check(rename("$tmp/archive", $target) && rename("$tmp/meta", "$target.json"), 'Cadangan tidak dapat disimpan.');
    echo "Cadangan tersimpan di storage/backups/$stamp", PHP_EOL;
    return $stamp;
}

/** Never accepts a destination parameter. Restore uses a new, loopback-only MySQL instance. */
function verifyDump(string $tmp, string $file): void
{
    check((bool) preg_match('/^rona-\d{8}-\d{6}-[0-9a-f]{8}\.rona$/D', $file), 'Pilih nama berkas .rona di storage/backups.');
    $archive = WORK . '/' . $file;
    check(is_file($archive) && is_file("$archive.json"), 'Cadangan atau metadata tidak ditemukan.');
    $metadata = json_decode(file_get_contents("$archive.json"), true, flags: JSON_THROW_ON_ERROR);
    check(hash_equals($metadata['sha256'] ?? '', hash_file('sha256', $archive)), 'Checksum cadangan tidak sesuai.');
    $probe = @stream_socket_server('tcp://127.0.0.1:' . TEST_PORT);
    check((bool) $probe, 'Port MySQL uji sedang dipakai. Verifikasi dibatalkan.');
    fclose($probe);
    protect('Unprotect', $archive, "$tmp/dump.sql");
    $password = bin2hex(random_bytes(24));
    $owner = bin2hex(random_bytes(24));
    $data = "$tmp/data";
    $params = [MYSQL . '/bin/mysqld.exe', '--no-defaults', '--basedir=' . MYSQL, "--datadir=$data",
        '--bind-address=127.0.0.1', '--port=' . TEST_PORT, '--mysqlx=OFF', '--skip-log-bin', '--local-infile=OFF',
        '--secure-file-priv=NULL', '--performance-schema=OFF', '--max-connections=8',
        '--innodb-buffer-pool-size=32M', '--innodb-redo-log-capacity=16M', "--log-error=$tmp/test.err"];
    run([...$params, '--initialize-insecure'], 'MySQL sementara gagal diinisialisasi.');
    $setup = "ALTER USER 'root'@'localhost' IDENTIFIED BY '$owner';\n" .
        "CREATE DATABASE rona_test CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;\n" .
        "CREATE USER 'test_client'@'127.0.0.1' IDENTIFIED BY '$password';\n" .
        "GRANT SELECT, CREATE, INSERT, REFERENCES ON rona_test.* TO 'test_client'@'127.0.0.1';\n" .
        "GRANT SHUTDOWN ON *.* TO 'test_client'@'127.0.0.1';\n";
    check(file_put_contents("$tmp/first.sql", $setup) === strlen($setup), 'Berkas instalasi sementara gagal.');
    $args = clientArgs($tmp, $password, 'test_client', TEST_PORT);
    $proc = process([...$params, "--init-file=$tmp/first.sql", "--pid-file=$tmp/test.pid", '--console']);
    $connected = false;
    $db = null;
    try {
        for ($n = 0; $n < 100 && proc_get_status($proc)['running']; $n++) {
            usleep(250000);
            if (!is_file("$tmp/test.pid")) {
                continue;
            }
            try {
                $db = new PDO('mysql:host=127.0.0.1;port=' . TEST_PORT . ';dbname=rona_test;charset=utf8mb4',
                    'test_client', $password, [PDO::ATTR_TIMEOUT => 2]);
                break;
            } catch (\PDOException) {
                // The listener may open just before account initialization completes.
            }
        }
        check($db !== null, 'MySQL uji tidak siap.');
        validateDirectory($db, $data);
        $connected = true;
        check(!$db->query('SHOW TABLES')->fetchColumn(), 'Basis data uji tidak kosong.');
        run([MYSQL . '/bin/mysql.exe', ...$args, '--binary-mode', '--local-infile=0', '--default-character-set=utf8mb4',
            '--database=rona_test'], 'Pemulihan SQL pada server uji gagal.', "$tmp/dump.sql");
        $restored = fingerprint($db);
        check($metadata['tables'] === $restored['tables'] && hash_equals($metadata['content'], $restored['content']),
            'Isi setelah pemulihan tidak sesuai.');
    } finally {
        $db = null;
        if ($connected) {
            proc_close(process([MYSQL . '/bin/mysqladmin.exe', ...$args, 'shutdown']));
            // mysqladmin can return before the Windows child finishes rotating its redo log.
            for ($i = 0; $i < 300; $i++) {
                clearstatcache(true, "$tmp/test.pid");
                if (!is_file("$tmp/test.pid")) {
                    break;
                }
                usleep(100000);
            }
        }
        if (proc_get_status($proc)['running']) {
            // Only the child launched above can be terminated here.
            proc_terminate($proc);
        }
        proc_close($proc);
    }
    echo 'Pemulihan uji sesuai untuk ' . $restored['tables'] . ' tabel di port ' . TEST_PORT . '.', PHP_EOL;
}

function cleanup(string $dir): void
{
    $resolved = realpath($dir);
    $root = realpath(WORK);
    check($root !== false && $resolved !== false && dirname($resolved) === $root
        && preg_match('/^temp-[0-9a-f]{24}$/D', basename($resolved)) === 1, 'Direktori sementara tidak sesuai.');
    // Close directory iterators before removing files. Windows may hold handles after shutdown.
    check(!file_exists("$resolved/test.pid"), 'Tunggu sampai proses MySQL uji selesai.');
    $paths = [];
    $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($resolved, \FilesystemIterator::SKIP_DOTS),
        \RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($iterator as $item) {
        $path = $item->getRealPath();
        check(!$item->isLink() && $path && str_starts_with($path, $resolved . DIRECTORY_SEPARATOR),
            'Lokasi berkas sementara tidak sesuai.');
        $paths[$path] = $item->isDir();
    }
    unset($item, $iterator);
    $paths[$resolved] = true;
    foreach ($paths as $path => $folder) {
        for ($attempt = 1; $attempt <= 50; $attempt++) {
            clearstatcache(true, $path);
            if (!file_exists($path) || ($folder ? @rmdir($path) : @unlink($path))) {
                continue 2;
            }
            usleep(100000);
        }
        throw new RuntimeException('Berkas sementara masih terkunci di ' . basename($resolved) . ' (' . basename($path) . ').');
    }
}

ini_set('display_errors', '0');
ini_set('log_errors', '0');
set_error_handler(static function ($level, $message) {
    if (error_reporting() & $level) {
        throw new RuntimeException('Akses berkas gagal. Periksa ruang penyimpanan dan izin direktori cadangan.');
    }
});
try {
    $action = $argv[1] ?? '';
    check(in_array($action, ['create', 'verify'], true), 'Gunakan php bin/backup.php create atau verify nama.rona.');
    if (!is_dir(WORK)) {
        mkdir(WORK, 0700, true);
    }
    check(dirname(realpath(WORK)) === realpath(__DIR__ . '/../storage'), 'Lokasi cadangan di luar storage.');
    $temp = str_replace('\\', '/', realpath(WORK)) . '/temp-' . bin2hex(random_bytes(12));
    mkdir($temp, 0700);
    try {
        if ($action === 'create') {
            makeDump($temp);
        } else {
            verifyDump($temp, $argv[2] ?? '');
        }
    } finally {
        cleanup($temp);
    }
} catch (Throwable $error) {
    $reason = get_class($error) === RuntimeException::class ? $error->getMessage() :
        'Operasi gagal. Periksa instalasi MySQL, lokasi cadangan dan koneksi khusus Rona.';
    fwrite(STDERR, $reason . PHP_EOL);
    exit(1);
}
