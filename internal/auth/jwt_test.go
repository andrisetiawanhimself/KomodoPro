package auth

import (
	"encoding/base64"
	"encoding/json"
	"testing"
	"time"
)

func makeFakeJWT(claims map[string]any) string {
	hdr := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"RS256","typ":"JWT"}`))
	b, _ := json.Marshal(claims)
	pld := base64.RawURLEncoding.EncodeToString(b)
	return hdr + "." + pld + ".sig"
}

func TestIntrospectJWT_ValidServiceAccount(t *testing.T) {
	exp := time.Now().Add(2 * time.Hour).Unix()
	tok := makeFakeJWT(map[string]any{
		"sub": "system:serviceaccount:imigrasi-prod:komodo-reader",
		"exp": exp,
	})
	info := IntrospectJWT(tok)
	if !info.IsJWT || info.IsExpired {
		t.Fatalf("expected valid non-expired JWT, got %+v", info)
	}
	if info.Namespace != "imigrasi-prod" || info.ServiceAccount != "komodo-reader" {
		t.Fatalf("unexpected SA/namespace: %+v", info)
	}
}

func TestIntrospectJWT_ExpiredAndOpaque(t *testing.T) {
	expired := makeFakeJWT(map[string]any{
		"sub": "system:serviceaccount:default:admin",
		"exp": time.Now().Add(-10 * time.Minute).Unix(),
	})
	if info := IntrospectJWT(expired); !info.IsExpired {
		t.Fatalf("expected expired JWT")
	}

	opaque := IntrospectJWT("sha256~abcdef123456")
	if opaque.TokenKind != "opaque_sha256" || opaque.IsJWT {
		t.Fatalf("expected opaque_sha256, got %+v", opaque)
	}
}
