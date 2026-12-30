package auth

import (
	"context"
	"encoding/base64"
	"fmt"
	"net/http"
	"sync"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/sso"
	"github.com/aws/aws-sdk-go-v2/service/sts"
	smithyhttp "github.com/aws/smithy-go/transport/http"
)

const eksTokenPrefix = "k8s-aws-v1."

type cachedEKSToken struct {
	token     string
	expiresAt time.Time
}

var (
	eksCacheMu sync.Mutex
	eksCache   = map[string]cachedEKSToken{} // Keyed strictly by clusterID
)

// InvalidateEKSToken clears cached EKS bearer token for a specific clusterID.
func InvalidateEKSToken(clusterID string) {
	eksCacheMu.Lock()
	defer eksCacheMu.Unlock()
	delete(eksCache, clusterID)
}

// GetEKSToken generates a k8s-aws-v1.* presigned STS GetCallerIdentity bearer token
// purely in Go via AWS SSO role credentials (zero external aws CLI required).
func GetEKSToken(ctx context.Context, clusterID, profileName, region, eksClusterName string) (string, error) {
	if clusterID == "" {
		clusterID = profileName + ":" + region + ":" + eksClusterName
	}

	eksCacheMu.Lock()
	if c, ok := eksCache[clusterID]; ok && time.Now().Before(c.expiresAt) {
		eksCacheMu.Unlock()
		return c.token, nil
	}
	eksCacheMu.Unlock()

	prof, err := GetProfileByName(profileName)
	if err != nil {
		return "", fmt.Errorf("read ~/.aws/config: %w", err)
	}
	if prof == nil {
		return "", fmt.Errorf("AWS profile %q not found in ~/.aws/config", profileName)
	}
	if prof.SSOAccountID == "" || prof.SSORoleName == "" || prof.SSORegion == "" {
		return "", fmt.Errorf("AWS profile %q missing SSO fields (sso_account_id / sso_role_name / sso_region)", profileName)
	}

	cacheEntry := findValidSSOCache(prof.SSOSession, prof.SSOStartURL)
	if cacheEntry == nil {
		return "", fmt.Errorf("AWS SSO session expired or not logged in for profile %q", profileName)
	}

	ssoClient := sso.New(sso.Options{
		Region:      prof.SSORegion,
		Credentials: aws.AnonymousCredentials{},
	})
	roleCreds, err := ssoClient.GetRoleCredentials(ctx, &sso.GetRoleCredentialsInput{
		AccessToken: aws.String(cacheEntry.AccessToken),
		AccountId:   aws.String(prof.SSOAccountID),
		RoleName:    aws.String(prof.SSORoleName),
	})
	if err != nil {
		return "", fmt.Errorf("aws sso GetRoleCredentials (%s): %w", profileName, err)
	}
	if roleCreds.RoleCredentials == nil {
		return "", fmt.Errorf("empty role credentials for profile %q", profileName)
	}

	if region == "" {
		region = prof.Region
	}
	if region == "" {
		region = "ap-southeast-3"
	}

	staticCreds := aws.CredentialsProviderFunc(func(context.Context) (aws.Credentials, error) {
		return aws.Credentials{
			AccessKeyID:     aws.ToString(roleCreds.RoleCredentials.AccessKeyId),
			SecretAccessKey: aws.ToString(roleCreds.RoleCredentials.SecretAccessKey),
			SessionToken:    aws.ToString(roleCreds.RoleCredentials.SessionToken),
			Source:          "KomodoPro-SSO",
		}, nil
	})

	stsClient := sts.New(sts.Options{
		Region:      region,
		Credentials: staticCreds,
	})
	presignClient := sts.NewPresignClient(stsClient)

	presigned, err := presignClient.PresignGetCallerIdentity(ctx, &sts.GetCallerIdentityInput{}, func(po *sts.PresignOptions) {
		po.ClientOptions = append(po.ClientOptions, func(o *sts.Options) {
			o.APIOptions = append(o.APIOptions, smithyhttp.AddHeaderValue("x-k8s-aws-id", eksClusterName))
			o.APIOptions = append(o.APIOptions, smithyhttp.AddHeaderValue("X-Amz-Expires", "60"))
		})
	})
	if err != nil {
		return "", fmt.Errorf("presign sts GetCallerIdentity: %w", err)
	}

	if presigned.Method != http.MethodGet && presigned.URL == "" {
		return "", fmt.Errorf("unexpected empty presigned URL")
	}

	token := eksTokenPrefix + base64.RawURLEncoding.EncodeToString([]byte(presigned.URL))

	// Presigned STS token is valid for 60s; cache for 45s per clusterID.
	eksCacheMu.Lock()
	eksCache[clusterID] = cachedEKSToken{
		token:     token,
		expiresAt: time.Now().Add(45 * time.Second),
	}
	eksCacheMu.Unlock()

	return token, nil
}
