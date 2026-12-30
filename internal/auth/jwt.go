package auth

import (
	"encoding/base64"
	"encoding/json"
	"strings"
	"time"
)

// JWTInfo holds introspected claims from an OKD/Kubernetes Bearer JWT.
type JWTInfo struct {
	IsJWT            bool       `json:"isJwt"`
	TokenKind        string     `json:"tokenKind"` // "jwt" | "opaque_sha256" | "unknown"
	Subject          string     `json:"subject"`
	Namespace        string     `json:"namespace"`
	ServiceAccount   string     `json:"serviceAccount"`
	Issuer           string     `json:"issuer"`
	IssuedAt         *time.Time `json:"issuedAt,omitempty"`
	ExpiresAt        *time.Time `json:"expiresAt,omitempty"`
	IsExpired        bool       `json:"isExpired"`
	ExpiresInSeconds int64      `json:"expiresInSeconds"`
}

// IntrospectJWT decodes the payload of a Kubernetes/OKD bearer token without verifying its signature.
func IntrospectJWT(token string) *JWTInfo {
	token = strings.TrimSpace(token)
	if token == "" {
		return &JWTInfo{TokenKind: "unknown"}
	}
	if strings.HasPrefix(token, "sha256~") {
		return &JWTInfo{
			IsJWT:     false,
			TokenKind: "opaque_sha256",
		}
	}

	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return &JWTInfo{IsJWT: false, TokenKind: "unknown"}
	}

	payloadBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		// Fallback with padding if needed
		padded := parts[1]
		if m := len(padded) % 4; m != 0 {
			padded += strings.Repeat("=", 4-m)
		}
		payloadBytes, err = base64.URLEncoding.DecodeString(padded)
		if err != nil {
			return &JWTInfo{IsJWT: false, TokenKind: "unknown"}
		}
	}

	var claims map[string]any
	if err := json.Unmarshal(payloadBytes, &claims); err != nil {
		return &JWTInfo{IsJWT: false, TokenKind: "unknown"}
	}

	info := &JWTInfo{
		IsJWT:     true,
		TokenKind: "jwt",
	}

	if sub, ok := claims["sub"].(string); ok {
		info.Subject = sub
		// Parse system:serviceaccount:<namespace>:<name>
		if strings.HasPrefix(sub, "system:serviceaccount:") {
			rest := strings.TrimPrefix(sub, "system:serviceaccount:")
			if idx := strings.Index(rest, ":"); idx > 0 {
				info.Namespace = rest[:idx]
				info.ServiceAccount = rest[idx+1:]
			}
		}
	}
	if iss, ok := claims["iss"].(string); ok {
		info.Issuer = iss
	}
	if ns, ok := claims["kubernetes.io/serviceaccount/namespace"].(string); ok && ns != "" {
		info.Namespace = ns
	}
	if sa, ok := claims["kubernetes.io/serviceaccount/service-account.name"].(string); ok && sa != "" {
		info.ServiceAccount = sa
	}
	// Kubernetes bound SA v1 nested claim: "kubernetes.io": {"namespace": "...", "serviceaccount": {"name": "..."}}
	if kio, ok := claims["kubernetes.io"].(map[string]any); ok {
		if ns, ok := kio["namespace"].(string); ok && ns != "" {
			info.Namespace = ns
		}
		if saMap, ok := kio["serviceaccount"].(map[string]any); ok {
			if sa, ok := saMap["name"].(string); ok && sa != "" {
				info.ServiceAccount = sa
			}
		}
	}

	if iatF, ok := claims["iat"].(float64); ok && iatF > 0 {
		t := time.Unix(int64(iatF), 0).UTC()
		info.IssuedAt = &t
	}
	if expF, ok := claims["exp"].(float64); ok && expF > 0 {
		t := time.Unix(int64(expF), 0).UTC()
		info.ExpiresAt = &t
		rem := int64(time.Until(t).Seconds())
		info.ExpiresInSeconds = rem
		info.IsExpired = rem <= 0
	}

	return info
}
