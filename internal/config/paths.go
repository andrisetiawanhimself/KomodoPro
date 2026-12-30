package config

import (
	"os"
	"path/filepath"
)

// AppDir returns the local application data directory for KomodoPro (%APPDATA%\KomodoPro).
func AppDir() (string, error) {
	base, err := os.UserConfigDir()
	if err != nil || base == "" {
		home, herr := os.UserHomeDir()
		if herr != nil {
			return "", herr
		}
		base = filepath.Join(home, ".config")
	}
	dir := filepath.Join(base, "KomodoPro")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", err
	}
	return dir, nil
}

// DBPath returns the SQLite database file path.
func DBPath() (string, error) {
	dir, err := AppDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "komodopro.db"), nil
}

// MasterKeyPath returns the DPAPI-protected master key file path.
func MasterKeyPath() (string, error) {
	dir, err := AppDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "master.key"), nil
}

// KubeconfigPath returns the default local kubeconfig path (~/.kube/config or KUBECONFIG env).
func KubeconfigPath() string {
	if env := os.Getenv("KUBECONFIG"); env != "" {
		return env
	}
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return ""
	}
	return filepath.Join(home, ".kube", "config")
}

// AWSConfigPath returns the default local AWS config path (~/.aws/config).
func AWSConfigPath() string {
	if env := os.Getenv("AWS_CONFIG_FILE"); env != "" {
		return env
	}
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return ""
	}
	return filepath.Join(home, ".aws", "config")
}

// AWSSSOCacheDir returns the AWS CLI v2 compatible SSO cache directory (~/.aws/sso/cache).
func AWSSSOCacheDir() string {
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return ""
	}
	return filepath.Join(home, ".aws", "sso", "cache")
}
