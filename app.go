package main

import (
	"context"
	"database/sql"
	"log"

	"KomodoPro/internal/auth"
	"KomodoPro/internal/bindings"
	"KomodoPro/internal/config"
	"KomodoPro/internal/crypto"
	"KomodoPro/internal/k8s"
	"KomodoPro/internal/storage"
)

type App struct {
	ctx         context.Context
	db          *sql.DB
	clusterRepo *storage.ClusterRepo
	logsMgr     *k8s.LogStreamManager
	execMgr     *k8s.ExecManager

	ClusterAPI  *bindings.ClusterAPI
	ResourceAPI *bindings.ResourceAPI
	StreamAPI   *bindings.StreamAPI
	SettingsAPI *bindings.SettingsAPI
}

func NewApp() (*App, error) {
	keyPath, err := config.MasterKeyPath()
	if err != nil {
		return nil, err
	}
	vault, err := crypto.NewVault(keyPath)
	if err != nil {
		return nil, err
	}

	dbPath, err := config.DBPath()
	if err != nil {
		return nil, err
	}
	db, err := storage.OpenSQLite(dbPath)
	if err != nil {
		return nil, err
	}

	clusterRepo := storage.NewClusterRepo(db, vault)
	settingsRepo := storage.NewSettingsRepo(db)
	auditRepo := storage.NewAuditRepo(db)

	k8sMgr := k8s.NewManager(clusterRepo)
	logsMgr := k8s.NewLogStreamManager()
	execMgr := k8s.NewExecManager()

	return &App{
		db:          db,
		clusterRepo: clusterRepo,
		logsMgr:     logsMgr,
		execMgr:     execMgr,
		ClusterAPI:  bindings.NewClusterAPI(clusterRepo, k8sMgr),
		ResourceAPI: bindings.NewResourceAPI(k8sMgr, auditRepo),
		StreamAPI:   bindings.NewStreamAPI(k8sMgr, logsMgr, execMgr, auditRepo),
		SettingsAPI: bindings.NewSettingsAPI(settingsRepo),
	}, nil
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	a.ClusterAPI.SetContext(ctx)
	a.ResourceAPI.SetContext(ctx)
	a.StreamAPI.SetContext(ctx)
	a.SettingsAPI.SetContext(ctx)

	// Auto-sync new contexts from ~/.kube/config on startup
	if res, err := auth.SyncKubeconfig(a.clusterRepo, ""); err != nil {
		log.Printf("[startup] kubeconfig auto-sync warning: %v", err)
	} else if res != nil && (res.Added > 0 || res.Updated > 0) {
		log.Printf("[startup] kubeconfig auto-sync: found=%d added=%d updated=%d", res.Found, res.Added, res.Updated)
	}
}

func (a *App) shutdown(ctx context.Context) {
	if a.logsMgr != nil {
		a.logsMgr.StopAll()
	}
	if a.execMgr != nil {
		a.execMgr.CloseAll()
	}
	if a.db != nil {
		_ = a.db.Close()
	}
}
