package auth

import (
	"bufio"
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"time"

	"KomodoPro/internal/config"
)

// AWSProfile represents a profile parsed from ~/.aws/config.
type AWSProfile struct {
	Name          string     `json:"name"`
	Region        string     `json:"region"`
	SSOSession    string     `json:"ssoSession,omitempty"`
	SSOStartURL   string     `json:"ssoStartUrl,omitempty"`
	SSORegion     string     `json:"ssoRegion,omitempty"`
	SSOAccountID  string     `json:"ssoAccountId,omitempty"`
	SSORoleName   string     `json:"ssoRoleName,omitempty"`
	SessionActive bool       `json:"sessionActive"`
	ExpiresAt     *time.Time `json:"expiresAt,omitempty"`
}

type ssoSessionBlock struct {
	StartURL string
	Region   string
}

type ssoCacheEntry struct {
	StartURL              string `json:"startUrl"`
	Region                string `json:"region"`
	AccessToken           string `json:"accessToken"`
	ExpiresAt             string `json:"expiresAt"`
	ClientID              string `json:"clientId,omitempty"`
	ClientSecret          string `json:"clientSecret,omitempty"`
	RegistrationExpiresAt string `json:"registrationExpiresAt,omitempty"`
}

// ListAWSProfiles parses ~/.aws/config and checks ~/.aws/sso/cache for active SSO sessions.
func ListAWSProfiles() ([]AWSProfile, error) {
	cfgPath := config.AWSConfigPath()
	if cfgPath == "" {
		return nil, nil
	}
	f, err := os.Open(cfgPath)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	defer f.Close()

	sessions := make(map[string]ssoSessionBlock)
	var profiles []AWSProfile
	var curProfile *AWSProfile
	var curSessionName string

	flush := func() {
		if curProfile != nil {
			profiles = append(profiles, *curProfile)
			curProfile = nil
		}
		curSessionName = ""
	}

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") || strings.HasPrefix(line, ";") {
			continue
		}
		if strings.HasPrefix(line, "[") && strings.HasSuffix(line, "]") {
			flush()
			section := strings.TrimSpace(line[1 : len(line)-1])
			if section == "default" {
				curProfile = &AWSProfile{Name: "default"}
			} else if strings.HasPrefix(section, "profile ") {
				curProfile = &AWSProfile{Name: strings.TrimSpace(strings.TrimPrefix(section, "profile "))}
			} else if strings.HasPrefix(section, "sso-session ") {
				curSessionName = strings.TrimSpace(strings.TrimPrefix(section, "sso-session "))
			}
			continue
		}

		eq := strings.Index(line, "=")
		if eq <= 0 {
			continue
		}
		k := strings.TrimSpace(line[:eq])
		v := strings.TrimSpace(line[eq+1:])

		if curSessionName != "" {
			sb := sessions[curSessionName]
			switch k {
			case "sso_start_url":
				sb.StartURL = v
			case "sso_region":
				sb.Region = v
			}
			sessions[curSessionName] = sb
		} else if curProfile != nil {
			switch k {
			case "region":
				curProfile.Region = v
			case "sso_session":
				curProfile.SSOSession = v
			case "sso_start_url":
				curProfile.SSOStartURL = v
			case "sso_region":
				curProfile.SSORegion = v
			case "sso_account_id":
				curProfile.SSOAccountID = v
			case "sso_role_name":
				curProfile.SSORoleName = v
			}
		}
	}
	flush()

	if err := scanner.Err(); err != nil {
		return nil, err
	}

	// Resolve sso_session references & check SSO cache status
	for i := range profiles {
		p := &profiles[i]
		if p.SSOSession != "" {
			if sb, ok := sessions[p.SSOSession]; ok {
				if p.SSOStartURL == "" {
					p.SSOStartURL = sb.StartURL
				}
				if p.SSORegion == "" {
					p.SSORegion = sb.Region
				}
			}
		}
		if entry := findValidSSOCache(p.SSOSession, p.SSOStartURL); entry != nil {
			p.SessionActive = true
			if t, err := parseAWSTime(entry.ExpiresAt); err == nil {
				p.ExpiresAt = &t
			}
		}
	}

	return profiles, nil
}

// GetProfileByName returns a single parsed AWS profile by name.
func GetProfileByName(name string) (*AWSProfile, error) {
	profiles, err := ListAWSProfiles()
	if err != nil {
		return nil, err
	}
	for i := range profiles {
		if profiles[i].Name == name {
			return &profiles[i], nil
		}
	}
	return nil, nil
}

func findValidSSOCache(ssoSession, startURL string) *ssoCacheEntry {
	cacheDir := config.AWSSSOCacheDir()
	if cacheDir == "" {
		return nil
	}

	// 1. Try deterministic AWS CLI v2 filenames (sha1 of ssoSession or startURL)
	candidates := make([]string, 0, 2)
	if ssoSession != "" {
		candidates = append(candidates, filepath.Join(cacheDir, sha1Hex(ssoSession)+".json"))
	}
	if startURL != "" {
		candidates = append(candidates, filepath.Join(cacheDir, sha1Hex(startURL)+".json"))
	}
	for _, path := range candidates {
		if entry := readValidSSOCacheFile(path, startURL); entry != nil {
			return entry
		}
	}

	// 2. Scan cache dir for matching startUrl
	entries, err := os.ReadDir(cacheDir)
	if err != nil {
		return nil
	}
	for _, de := range entries {
		if de.IsDir() || !strings.HasSuffix(de.Name(), ".json") {
			continue
		}
		if entry := readValidSSOCacheFile(filepath.Join(cacheDir, de.Name()), startURL); entry != nil {
			return entry
		}
	}
	return nil
}

func readValidSSOCacheFile(path, expectedStartURL string) *ssoCacheEntry {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	var entry ssoCacheEntry
	if err := json.Unmarshal(data, &entry); err != nil {
		return nil
	}
	if entry.AccessToken == "" || entry.ExpiresAt == "" {
		return nil
	}
	if expectedStartURL != "" && entry.StartURL != "" && !strings.EqualFold(entry.StartURL, expectedStartURL) {
		return nil
	}
	exp, err := parseAWSTime(entry.ExpiresAt)
	if err != nil || time.Now().UTC().Add(30*time.Second).After(exp) {
		return nil
	}
	return &entry
}

func parseAWSTime(s string) (time.Time, error) {
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		return t.UTC(), nil
	}
	return time.Parse("2006-01-02T15:04:05UTC", s)
}

func sha1Hex(s string) string {
	sum := sha1.Sum([]byte(s))
	return hex.EncodeToString(sum[:])
}
