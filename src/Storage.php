<?php
declare(strict_types=1);

namespace Rona;

use PDO;
use Throwable;

final class ApiError extends \RuntimeException {}

function setting(string $key, string $fallback = ''): string
{
    $value = getenv($key);
    return $value !== false ? $value : ($_ENV[$key] ?? $_SERVER[$key] ?? $fallback);
}

/** The web process never installs tables or seeds credentials. */
final class Storage
{
    public readonly PDO $db;
    private readonly bool $mysql;

    public function __construct()
    {
        $dsn = setting('RONA_DSN') ?: 'sqlite:' . dirname(__DIR__) . '/storage/rona.sqlite';
        $this->db = new PDO($dsn, setting('RONA_DB_USER'), setting('RONA_DB_PASS'), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);
        $this->mysql = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql';
        if ($this->mysql) {
            $this->db->exec('SET NAMES utf8mb4');
            $this->db->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        } else {
            $this->db->exec('PRAGMA foreign_keys = ON');
            $this->db->exec('PRAGMA busy_timeout = 5000');
        }
    }

    public function query(string $sql, array $values = []): \PDOStatement
    {
        $statement = $this->db->prepare($sql);
        $statement->execute($values);
        return $statement;
    }

    public function one(string $sql, array $values = []): ?array
    {
        return $this->query($sql, $values)->fetch() ?: null;
    }

    public function insert(string $sql, array $values): int
    {
        $this->query($sql, $values);
        return (int) $this->db->lastInsertId();
    }

    /** Serialize staff writes, including the read/check phase, across SQLite and InnoDB. */
    public function transaction(callable $action, bool $write = true): mixed
    {
        $this->db->beginTransaction();
        try {
            if ($write) {
                $this->db->exec('UPDATE write_lock SET flip = 1 - flip WHERE id = 1');
            }
            $result = $action();
            $this->db->commit();
            return $result;
        } catch (Throwable $failure) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $failure;
        }
    }

    public function install(): void
    {
        $auto = $this->mysql ? 'BIGINT PRIMARY KEY AUTO_INCREMENT' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
        $engine = $this->mysql ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin' : '';
        $tables = [
            'write_lock' => 'id INTEGER PRIMARY KEY, flip INTEGER NOT NULL',
            'staff' => "id $auto, name VARCHAR(120) NOT NULL, email VARCHAR(254) UNIQUE NOT NULL,
                        password_hash VARCHAR(255) NOT NULL, role VARCHAR(24) NOT NULL, active INTEGER NOT NULL,
                        CHECK (role IN ('admin','reviewer'))",
            'login_failures' => "id $auto, client_key VARCHAR(64) NOT NULL, attempted_at BIGINT NOT NULL",
            'sources' => "id $auto, fingerprint VARCHAR(64) NOT NULL UNIQUE, authors TEXT NOT NULL,
                          title VARCHAR(500) NOT NULL, pub_year INTEGER, publisher VARCHAR(255) NOT NULL,
                          doi VARCHAR(255) NOT NULL, url TEXT NOT NULL",
            'ingredients' => "id $auto, name VARCHAR(160) NOT NULL UNIQUE, active INTEGER NOT NULL,
                              source_id BIGINT NOT NULL, FOREIGN KEY (source_id) REFERENCES sources(id)",
            'ingredient_terms' => "id $auto, ingredient_id BIGINT NOT NULL, term VARCHAR(160) NOT NULL,
                                   normalized VARCHAR(160) NOT NULL UNIQUE, canonical INTEGER NOT NULL,
                                   source_id BIGINT NOT NULL, FOREIGN KEY (ingredient_id) REFERENCES ingredients(id),
                                   FOREIGN KEY (source_id) REFERENCES sources(id)",
            'rules' => "id $auto, a BIGINT NOT NULL, b BIGINT NOT NULL, CHECK (a <> b),
                        FOREIGN KEY (a) REFERENCES ingredients(id), FOREIGN KEY (b) REFERENCES ingredients(id)",
            // A NULL public_slot can appear many times. Slot 1 is unique per rule.
            'versions' => "id $auto, rule_id BIGINT NOT NULL, version_no INTEGER NOT NULL, previous_id BIGINT,
                           author_id BIGINT NOT NULL, finding TEXT NOT NULL, limits_text TEXT NOT NULL,
                           status VARCHAR(24) NOT NULL, public_slot INTEGER,
                           UNIQUE (rule_id,version_no), UNIQUE (rule_id,public_slot),
                           CHECK ((status = 'published' AND public_slot IS NOT NULL AND public_slot = 1)
                               OR (status <> 'published' AND public_slot IS NULL)),
                           FOREIGN KEY (rule_id) REFERENCES rules(id), FOREIGN KEY (previous_id) REFERENCES versions(id),
                           FOREIGN KEY (author_id) REFERENCES staff(id)",
            'conditions_list' => "id $auto, version_id BIGINT NOT NULL, predicate VARCHAR(40) NOT NULL,
                                  side VARCHAR(16), expected VARCHAR(100), FOREIGN KEY (version_id) REFERENCES versions(id)",
            'version_references' => "id $auto, version_id BIGINT NOT NULL, source_id BIGINT NOT NULL,
                                     location VARCHAR(255) NOT NULL, note TEXT NOT NULL,
                                     FOREIGN KEY (version_id) REFERENCES versions(id), FOREIGN KEY (source_id) REFERENCES sources(id)",
            'reviews' => 'version_id BIGINT PRIMARY KEY, reviewer_id BIGINT NOT NULL,
                          decision VARCHAR(24) NOT NULL, reason TEXT NOT NULL, reviewed_at VARCHAR(32) NOT NULL,
                          FOREIGN KEY (version_id) REFERENCES versions(id), FOREIGN KEY (reviewer_id) REFERENCES staff(id)',
            'status_history' => "id $auto, version_id BIGINT NOT NULL, staff_id BIGINT NOT NULL,
                                 old_status VARCHAR(24), new_status VARCHAR(24) NOT NULL,
                                 reason TEXT NOT NULL, changed_at VARCHAR(32) NOT NULL,
                                 FOREIGN KEY (version_id) REFERENCES versions(id), FOREIGN KEY (staff_id) REFERENCES staff(id)",
            'version_signals' => 'version_id BIGINT PRIMARY KEY, signal_name VARCHAR(24) NOT NULL, FOREIGN KEY (version_id) REFERENCES versions(id)',
            'local_products' => 'slug VARCHAR(100) PRIMARY KEY, payload MEDIUMTEXT NOT NULL, image_data MEDIUMTEXT NOT NULL',
            'product_events' => "id $auto, staff_id BIGINT NOT NULL, change_note VARCHAR(255) NOT NULL, logged_at VARCHAR(32) NOT NULL, FOREIGN KEY (staff_id) REFERENCES staff(id)",
            'evaluations' => "id $auto, receipt VARCHAR(64) NOT NULL UNIQUE, answers TEXT NOT NULL, score DOUBLE NOT NULL, accepted INTEGER NOT NULL, recorded_on VARCHAR(10) NOT NULL",
        ];
        foreach ($tables as $name => $columns) {
            $this->db->exec("CREATE TABLE IF NOT EXISTS $name ($columns)$engine");
        }
        $insert = $this->mysql ? 'INSERT IGNORE' : 'INSERT OR IGNORE';
        $this->db->exec("$insert INTO write_lock (id, flip) VALUES (1,0)");
    }
}
