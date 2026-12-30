package auth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"KomodoPro/internal/config"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/ssooidc"
	ssooidctypes "github.com/aws/aws-sdk-go-v2/service/ssooidc/types"
)

// DeviceAuthSession holds the details needed to complete AWS SSO Device-Code login in the browser.
type DeviceAuthSession struct {
	Profile                 string `json:"profile"`
	SSOSession              string `json:"ssoSession"`
	StartURL                string `json:"startUrl"`
	SSORegion               string `json:"ssoRegion"`
	ClientID                string `json:"clientId"`
	ClientSecret            string `json:"clientSecret"`
	DeviceCode              string `json:"deviceCode"`
	UserCode                string `json:"userCode"`
	VerificationURI         string `json:"verificationUri"`
	VerificationURIComplete string `json:"verificationUriComplete"`
	ExpiresIn               int32  `json:"expiresIn"`
	Interval                int32  `json:"interval"`
}

// StartAWSSSOAuth initiates an AWS SSO OIDC device authorization flow for the given profile.
func StartAWSSSOAuth(ctx context.Context, profileName string) (*DeviceAuthSession, error) {
	prof, err := GetProfileByName(profileName)
	if err != nil {
		return nil, err
	}
	if prof == nil {
		return nil, fmt.Errorf("AWS profile %q not found in ~/.aws/config", profileName)
	}
	if prof.SSOStartURL == "" || prof.SSORegion == "" {
		return nil, fmt.Errorf("AWS profile %q does not have sso_start_url / sso_region configured", profileName)
	}

	oidcClient := ssooidc.New(ssooidc.Options{
		Region:      prof.SSORegion,
		Credentials: aws.AnonymousCredentials{},
	})

	regOut, err := oidcClient.RegisterClient(ctx, &ssooidc.RegisterClientInput{
		ClientName: aws.String("KomodoPro-Desktop"),
		ClientType: aws.String("public"),
		Scopes:     []string{"sso:account:access"},
	})
	if err != nil {
		return nil, fmt.Errorf("ssooidc RegisterClient: %w", err)
	}

	devOut, err := oidcClient.StartDeviceAuthorization(ctx, &ssooidc.StartDeviceAuthorizationInput{
		ClientId:     regOut.ClientId,
		ClientSecret: regOut.ClientSecret,
		StartUrl:     aws.String(prof.SSOStartURL),
	})
	if err != nil {
		return nil, fmt.Errorf("ssooidc StartDeviceAuthorization: %w", err)
	}

	interval := devOut.Interval
	if interval <= 0 {
		interval = 2
	}

	return &DeviceAuthSession{
		Profile:                 profileName,
		SSOSession:              prof.SSOSession,
		StartURL:                prof.SSOStartURL,
		SSORegion:               prof.SSORegion,
		ClientID:                aws.ToString(regOut.ClientId),
		ClientSecret:            aws.ToString(regOut.ClientSecret),
		DeviceCode:              aws.ToString(devOut.DeviceCode),
		UserCode:                aws.ToString(devOut.UserCode),
		VerificationURI:         aws.ToString(devOut.VerificationUri),
		VerificationURIComplete: aws.ToString(devOut.VerificationUriComplete),
		ExpiresIn:               devOut.ExpiresIn,
		Interval:                interval,
	}, nil
}

// PollAWSSSOToken polls CreateToken until the user authorizes the device or the session expires,
// then writes an AWS CLI v2 compatible cache file to ~/.aws/sso/cache/.
func PollAWSSSOToken(ctx context.Context, sess *DeviceAuthSession) (*time.Time, error) {
	oidcClient := ssooidc.New(ssooidc.Options{
		Region:      sess.SSORegion,
		Credentials: aws.AnonymousCredentials{},
	})

	interval := time.Duration(sess.Interval) * time.Second
	if interval < 2*time.Second {
		interval = 2 * time.Second
	}
	deadline := time.Now().Add(time.Duration(sess.ExpiresIn) * time.Second)

	for {
		if time.Now().After(deadline) {
			return nil, errors.New("AWS SSO device authorization timed out")
		}
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(interval):
		}

		tokOut, err := oidcClient.CreateToken(ctx, &ssooidc.CreateTokenInput{
			ClientId:     aws.String(sess.ClientID),
			ClientSecret: aws.String(sess.ClientSecret),
			DeviceCode:   aws.String(sess.DeviceCode),
			GrantType:    aws.String("urn:ietf:params:oauth:grant-type:device_code"),
		})
		if err != nil {
			var pending *ssooidctypes.AuthorizationPendingException
			if errors.As(err, &pending) {
				continue
			}
			var slowDown *ssooidctypes.SlowDownException
			if errors.As(err, &slowDown) {
				interval += 2 * time.Second
				continue
			}
			return nil, fmt.Errorf("ssooidc CreateToken: %w", err)
		}

		expiresAt := time.Now().UTC().Add(time.Duration(tokOut.ExpiresIn) * time.Second)
		if err := writeSSOCache(sess, aws.ToString(tokOut.AccessToken), expiresAt); err != nil {
			return nil, err
		}
		return &expiresAt, nil
	}
}

func writeSSOCache(sess *DeviceAuthSession, accessToken string, expiresAt time.Time) error {
	cacheDir := config.AWSSSOCacheDir()
	if cacheDir == "" {
		return errors.New("cannot determine ~/.aws/sso/cache directory")
	}
	if err := os.MkdirAll(cacheDir, 0o700); err != nil {
		return err
	}

	key := sess.StartURL
	if sess.SSOSession != "" {
		key = sess.SSOSession
	}
	entry := ssoCacheEntry{
		StartURL:    sess.StartURL,
		Region:      sess.SSORegion,
		AccessToken: accessToken,
		ExpiresAt:   expiresAt.UTC().Format(time.RFC3339),
		ClientID:    sess.ClientID,
	}
	data, err := json.MarshalIndent(entry, "", "  ")
	if err != nil {
		return err
	}
	target := filepath.Join(cacheDir, sha1Hex(key)+".json")
	return os.WriteFile(target, data, 0o600)
}
