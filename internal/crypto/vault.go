package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"os"
	"sync"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Vault provides AES-256-GCM encryption/decryption backed by a Windows DPAPI-protected 32-byte master key.
type Vault struct {
	mu  sync.RWMutex
	key []byte
}

// NewVault loads or creates a DPAPI-protected 32-byte master key at keyPath.
func NewVault(keyPath string) (*Vault, error) {
	if data, err := os.ReadFile(keyPath); err == nil && len(data) > 0 {
		rawKey, derr := dpapiDecrypt(data)
		if derr != nil {
			return nil, fmt.Errorf("decrypt master key via DPAPI: %w", derr)
		}
		if len(rawKey) != 32 {
			return nil, fmt.Errorf("invalid master key length: %d", len(rawKey))
		}
		return &Vault{key: rawKey}, nil
	}

	rawKey := make([]byte, 32)
	if _, err := io.ReadFull(rand.Reader, rawKey); err != nil {
		return nil, fmt.Errorf("generate master key: %w", err)
	}
	protected, err := dpapiEncrypt(rawKey)
	if err != nil {
		return nil, fmt.Errorf("protect master key via DPAPI: %w", err)
	}
	if err := os.WriteFile(keyPath, protected, 0o600); err != nil {
		return nil, fmt.Errorf("write master key: %w", err)
	}
	return &Vault{key: rawKey}, nil
}

// Encrypt encrypts plaintext with AES-256-GCM and returns a base64-encoded ciphertext.
func (v *Vault) Encrypt(plaintext string) (string, error) {
	if plaintext == "" {
		return "", nil
	}
	v.mu.RLock()
	defer v.mu.RUnlock()

	block, err := aes.NewCipher(v.key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}
	sealed := gcm.Seal(nonce, nonce, []byte(plaintext), nil)
	return base64.StdEncoding.EncodeToString(sealed), nil
}

// Decrypt decodes base64 ciphertext and decrypts it with AES-256-GCM.
func (v *Vault) Decrypt(encoded string) (string, error) {
	if encoded == "" {
		return "", nil
	}
	v.mu.RLock()
	defer v.mu.RUnlock()

	data, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(v.key)
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	if len(data) < gcm.NonceSize() {
		return "", errors.New("ciphertext too short")
	}
	nonce, ciphertext := data[:gcm.NonceSize()], data[gcm.NonceSize():]
	plain, err := gcm.Open(nil, nonce, ciphertext, nil)
	if err != nil {
		return "", err
	}
	return string(plain), nil
}

func dpapiEncrypt(data []byte) ([]byte, error) {
	var inBlob windows.DataBlob
	inBlob.Size = uint32(len(data))
	if len(data) > 0 {
		inBlob.Data = &data[0]
	}
	var outBlob windows.DataBlob
	if err := windows.CryptProtectData(&inBlob, nil, nil, 0, nil, 0, &outBlob); err != nil {
		return nil, err
	}
	defer windows.LocalFree(windows.Handle(unsafe.Pointer(outBlob.Data)))

	out := make([]byte, outBlob.Size)
	copy(out, unsafe.Slice(outBlob.Data, outBlob.Size))
	return out, nil
}

func dpapiDecrypt(data []byte) ([]byte, error) {
	var inBlob windows.DataBlob
	inBlob.Size = uint32(len(data))
	if len(data) > 0 {
		inBlob.Data = &data[0]
	}
	var outBlob windows.DataBlob
	if err := windows.CryptUnprotectData(&inBlob, nil, nil, 0, nil, 0, &outBlob); err != nil {
		return nil, err
	}
	defer windows.LocalFree(windows.Handle(unsafe.Pointer(outBlob.Data)))

	out := make([]byte, outBlob.Size)
	copy(out, unsafe.Slice(outBlob.Data, outBlob.Size))
	return out, nil
}
