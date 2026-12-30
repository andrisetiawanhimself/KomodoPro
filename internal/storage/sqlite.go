package storage

import (
	"database/sql"
	"fmt"

	_ "modernc.org/sqlite"
)

// OpenSQLite opens the local SQLite database in WAL mode and runs schema migrations.
func OpenSQLite(dbPath string) (*sql.DB, error) {
	dsn := fmt.Sprintf("file:%s?_pragma=journal_mode(WAL)&_pragma=foreign_keys(ON)&_pragma=busy_timeout(5000)", dbPath)
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	db.SetMaxOpenConns(1) // SQLite single-writer safety

	if err := db.Ping(); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("ping sqlite: %w", err)
	}

	if err := migrate(db); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("migrate sqlite: %w", err)
	}
	return db, nil
}

func migrate(db *sql.DB) error {
	const schema = `
CREATE TABLE IF NOT EXISTS clusters (
    id                 TEXT PRIMARY KEY,
    name               TEXT NOT NULL UNIQUE,
    distro             TEXT NOT NULL,
    auth_provider      TEXT NOT NULL,
    endpoint           TEXT NOT NULL,
    ca_cert_pem        TEXT DEFAULT '',
    skip_tls_verify    INTEGER NOT NULL DEFAULT 0,
    default_namespace  TEXT NOT NULL DEFAULT 'default',
    aws_profile        TEXT DEFAULT '',
    aws_region         TEXT DEFAULT '',
    eks_cluster_name   TEXT DEFAULT '',
    kube_context_name  TEXT DEFAULT '',
    auth_payload_enc   TEXT DEFAULT '',
    token_expires_at   DATETIME,
    source             TEXT NOT NULL DEFAULT 'manual',
    is_favorite        INTEGER NOT NULL DEFAULT 0,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS app_settings (
    key         TEXT PRIMARY KEY,
    value       TEXT NOT NULL,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS local_audit_logs (
    id           TEXT PRIMARY KEY,
    cluster_id   TEXT NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
    namespace    TEXT NOT NULL,
    action       TEXT NOT NULL,
    target_kind  TEXT NOT NULL,
    target_name  TEXT NOT NULL,
    details      TEXT DEFAULT '',
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_cluster_time ON local_audit_logs(cluster_id, created_at DESC);
`
	_, err := db.Exec(schema)
	return err
}
