package storage

import (
	"database/sql"
	"time"

	"github.com/google/uuid"
)

// AuditRepo records local workstation actions (Exec, Scale, Rollout Restart, YAML Apply).
type AuditRepo struct {
	db *sql.DB
}

func NewAuditRepo(db *sql.DB) *AuditRepo {
	return &AuditRepo{db: db}
}

func (r *AuditRepo) Record(clusterID, namespace, action, targetKind, targetName, details string) {
	if r.db == nil || clusterID == "" {
		return
	}
	_, _ = r.db.Exec(`
		INSERT INTO local_audit_logs (id, cluster_id, namespace, action, target_kind, target_name, details, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)
	`, uuid.NewString(), clusterID, namespace, action, targetKind, targetName, details, time.Now().UTC())
}

func (r *AuditRepo) ListByCluster(clusterID string, limit int) ([]LocalAuditLog, error) {
	if limit <= 0 {
		limit = 100
	}
	rows, err := r.db.Query(`
		SELECT id, cluster_id, namespace, action, target_kind, target_name, details, created_at
		FROM local_audit_logs
		WHERE cluster_id = ?
		ORDER BY created_at DESC
		LIMIT ?
	`, clusterID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []LocalAuditLog
	for rows.Next() {
		var item LocalAuditLog
		if err := rows.Scan(&item.ID, &item.ClusterID, &item.Namespace, &item.Action, &item.TargetKind, &item.TargetName, &item.Details, &item.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, item)
	}
	return out, rows.Err()
}
