package crypto

import (
	"path/filepath"
	"testing"
)

func TestVaultEncryptDecrypt(t *testing.T) {
	keyPath := filepath.Join(t.TempDir(), "master.key")
	v, err := NewVault(keyPath)
	if err != nil {
		t.Fatalf("NewVault failed: %v", err)
	}

	secret := "sha256~super-secret-okd-token"
	enc, err := v.Encrypt(secret)
	if err != nil || enc == "" || enc == secret {
		t.Fatalf("Encrypt failed: enc=%q err=%v", enc, err)
	}

	dec, err := v.Decrypt(enc)
	if err != nil || dec != secret {
		t.Fatalf("Decrypt mismatch: got %q err=%v", dec, err)
	}

	// Re-open vault from the same DPAPI-protected master.key
	v2, err := NewVault(keyPath)
	if err != nil {
		t.Fatalf("Re-open NewVault failed: %v", err)
	}
	dec2, err := v2.Decrypt(enc)
	if err != nil || dec2 != secret {
		t.Fatalf("Decrypt after reopen mismatch: got %q err=%v", dec2, err)
	}
}
