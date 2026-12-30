package bindings

import (
	"context"
	"os"

	"KomodoPro/internal/storage"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

type SettingsAPI struct {
	ctx  context.Context
	repo *storage.SettingsRepo
}

func NewSettingsAPI(repo *storage.SettingsRepo) *SettingsAPI {
	return &SettingsAPI{repo: repo}
}

func (a *SettingsAPI) SetContext(ctx context.Context) {
	a.ctx = ctx
}

func (a *SettingsAPI) GetAllSettings() (map[string]string, error) {
	return a.repo.GetAll()
}

func (a *SettingsAPI) GetSetting(key, fallback string) (string, error) {
	return a.repo.Get(key, fallback)
}

func (a *SettingsAPI) SetSetting(key, value string) error {
	return a.repo.Set(key, value)
}

func (a *SettingsAPI) SaveTextFile(defaultFilename, content string) (string, error) {
	if a.ctx == nil {
		return "", nil
	}
	path, err := wailsruntime.SaveFileDialog(a.ctx, wailsruntime.SaveDialogOptions{
		DefaultFilename: defaultFilename,
		Title:           "Save File",
	})
	if err != nil || path == "" {
		return "", err
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		return "", err
	}
	return path, nil
}
