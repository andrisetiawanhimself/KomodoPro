package storage

import (
	"database/sql"
	"errors"
	"time"

	"KomodoPro/internal/crypto"
	"github.com/google/uuid"
)

// ClusterRepo handles encrypted persistence of Cluster records in SQLite.
type ClusterRepo struct {
	db    *sql.DB
	vault *crypto.Vault
}

func NewClusterRepo(db *sql.DB, vault *crypto.Vault) *ClusterRepo {
	return &ClusterRepo{db: db, vault: vault}
}

func (r *ClusterRepo) List() ([]Cluster, error) {
	rows, err := r.db.Query(`
		SELECT id, name, distro, auth_provider, endpoint, ca_cert_pem, skip_tls_verify,
		       default_namespace, aws_profile, aws_region, eks_cluster_name, kube_context_name,
		       auth_payload_enc, token_expires_at, source, is_favorite, created_at, updated_at
		FROM clusters
		ORDER BY is_favorite DESC, name ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []Cluster
	for rows.Next() {
		c, err := scanCluster(rows, r.vault)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (r *ClusterRepo) GetByID(id string) (*Cluster, error) {
	row := r.db.QueryRow(`
		SELECT id, name, distro, auth_provider, endpoint, ca_cert_pem, skip_tls_verify,
		       default_namespace, aws_profile, aws_region, eks_cluster_name, kube_context_name,
		       auth_payload_enc, token_expires_at, source, is_favorite, created_at, updated_at
		FROM clusters
		WHERE id = ?
	`, id)
	c, err := scanCluster(row, r.vault)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &c, nil
}

func (r *ClusterRepo) GetByName(name string) (*Cluster, error) {
	row := r.db.QueryRow(`
		SELECT id, name, distro, auth_provider, endpoint, ca_cert_pem, skip_tls_verify,
		       default_namespace, aws_profile, aws_region, eks_cluster_name, kube_context_name,
		       auth_payload_enc, token_expires_at, source, is_favorite, created_at, updated_at
		FROM clusters
		WHERE name = ?
	`, name)
	c, err := scanCluster(row, r.vault)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &c, nil
}

func (r *ClusterRepo) Upsert(c *Cluster) error {
	if c.ID == "" {
		c.ID = uuid.NewString()
	}
	if c.DefaultNamespace == "" {
		c.DefaultNamespace = "default"
	}
	if c.Source == "" {
		c.Source = "manual"
	}

	encPayload := c.AuthPayloadEnc
	if c.AuthPayload != "" {
		var err error
		encPayload, err = r.vault.Encrypt(c.AuthPayload)
		if err != nil {
			return err
		}
		c.AuthPayloadEnc = encPayload
	}

	now := time.Now().UTC()
	if c.CreatedAt.IsZero() {
		c.CreatedAt = now
	}
	c.UpdatedAt = now

	_, err := r.db.Exec(`
		INSERT INTO clusters (
			id, name, distro, auth_provider, endpoint, ca_cert_pem, skip_tls_verify,
			default_namespace, aws_profile, aws_region, eks_cluster_name, kube_context_name,
			auth_payload_enc, token_expires_at, source, is_favorite, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT(id) DO UPDATE SET
			name = excluded.name,
			distro = excluded.distro,
			auth_provider = excluded.auth_provider,
			endpoint = excluded.endpoint,
			ca_cert_pem = excluded.ca_cert_pem,
			skip_tls_verify = excluded.skip_tls_verify,
			default_namespace = excluded.default_namespace,
			aws_profile = excluded.aws_profile,
			aws_region = excluded.aws_region,
			eks_cluster_name = excluded.eks_cluster_name,
			kube_context_name = excluded.kube_context_name,
			auth_payload_enc = CASE WHEN excluded.auth_payload_enc != '' THEN excluded.auth_payload_enc ELSE clusters.auth_payload_enc END,
			token_expires_at = excluded.token_expires_at,
			source = excluded.source,
			is_favorite = excluded.is_favorite,
			updated_at = excluded.updated_at
	`,
		c.ID, c.Name, c.Distro, c.AuthProvider, c.Endpoint, c.CACertPEM, boolToInt(c.SkipTLSVerify),
		c.DefaultNamespace, c.AWSProfile, c.AWSRegion, c.EKSClusterName, c.KubeContextName,
		encPayload, c.TokenExpiresAt, c.Source, boolToInt(c.IsFavorite), c.CreatedAt, c.UpdatedAt,
	)
	return err
}

func (r *ClusterRepo) Delete(id string) error {
	_, err := r.db.Exec(`DELETE FROM clusters WHERE id = ?`, id)
	return err
}

func (r *ClusterRepo) SetFavorite(id string, fav bool) error {
	_, err := r.db.Exec(`UPDATE clusters SET is_favorite = ?, updated_at = ? WHERE id = ?`, boolToInt(fav), time.Now().UTC(), id)
	return err
}

type rowScanner interface {
	Scan(dest ...any) error
}

func scanCluster(s rowScanner, vault *crypto.Vault) (Cluster, error) {
	var c Cluster
	var skipTLS, isFav int
	var tokenExp sql.NullTime
	err := s.Scan(
		&c.ID, &c.Name, &c.Distro, &c.AuthProvider, &c.Endpoint, &c.CACertPEM, &skipTLS,
		&c.DefaultNamespace, &c.AWSProfile, &c.AWSRegion, &c.EKSClusterName, &c.KubeContextName,
		&c.AuthPayloadEnc, &tokenExp, &c.Source, &isFav, &c.CreatedAt, &c.UpdatedAt,
	)
	if err != nil {
		return c, err
	}
	c.SkipTLSVerify = skipTLS != 0
	c.IsFavorite = isFav != 0
	if tokenExp.Valid {
		t := tokenExp.Time
		c.TokenExpiresAt = &t
	}
	if c.AuthPayloadEnc != "" && vault != nil {
		if plain, derr := vault.Decrypt(c.AuthPayloadEnc); derr == nil {
			c.AuthPayload = plain
		}
	}
	return c, nil
}

func boolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}
