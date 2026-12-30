package k8s

import (
	"context"
	"fmt"
	"sort"
	"time"

	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
)

var wibZone = time.FixedZone("WIB", 7*3600)

// EventItem represents a Kubernetes Event sorted newest-first with WIB timestamp and relative age.
type EventItem struct {
	Namespace string `json:"namespace"`
	Type      string `json:"type"` // Normal | Warning
	Reason    string `json:"reason"`
	Object    string `json:"object"`
	Message   string `json:"message"`
	Source    string `json:"source"`
	Count     int32  `json:"count"`
	LastSeen  string `json:"lastSeen"` // Local WIB formatted timestamp
	Age       string `json:"age"`      // Relative age (e.g. 4m, 2h, 3d)
	UnixTime  int64  `json:"unixTime"`
}

func (cc *ClusterClient) ListEvents(ctx context.Context, namespace string) ([]EventItem, error) {
	cctx, cancel := WithTimeout(ctx, 15*time.Second)
	defer cancel()

	list, err := cc.Clientset.CoreV1().Events(nsParam(namespace)).List(cctx, metav1.ListOptions{})
	if err != nil {
		return nil, err
	}

	type sortableEvent struct {
		ts   time.Time
		item EventItem
	}
	collected := make([]sortableEvent, 0, len(list.Items))

	for _, e := range list.Items {
		// Mandatory fallback chain: lastTimestamp -> eventTime -> firstTimestamp -> creationTimestamp
		ts := e.LastTimestamp.Time
		if ts.IsZero() && !e.EventTime.Time.IsZero() {
			ts = e.EventTime.Time
		}
		if ts.IsZero() && !e.FirstTimestamp.Time.IsZero() {
			ts = e.FirstTimestamp.Time
		}
		if ts.IsZero() {
			ts = e.CreationTimestamp.Time
		}

		cnt := e.Count
		if cnt <= 0 && e.Series != nil {
			cnt = e.Series.Count
		}
		if cnt <= 0 {
			cnt = 1
		}

		src := e.Source.Component
		if src == "" {
			src = e.ReportingController
		}

		collected = append(collected, sortableEvent{
			ts: ts,
			item: EventItem{
				Namespace: e.Namespace,
				Type:      e.Type,
				Reason:    e.Reason,
				Object:    fmt.Sprintf("%s/%s", e.InvolvedObject.Kind, e.InvolvedObject.Name),
				Message:   e.Message,
				Source:    src,
				Count:     cnt,
				LastSeen:  formatWIB(ts),
				Age:       formatAge(ts),
				UnixTime:  ts.Unix(),
			},
		})
	}

	// Sort newest-first
	sort.Slice(collected, func(i, j int) bool {
		return collected[i].ts.After(collected[j].ts)
	})

	out := make([]EventItem, len(collected))
	for i := range collected {
		out[i] = collected[i].item
	}
	return out, nil
}

func formatWIB(t time.Time) string {
	if t.IsZero() {
		return "-"
	}
	return t.In(wibZone).Format("2006-01-02 15:04:05 WIB")
}

func formatAge(t time.Time) string {
	if t.IsZero() {
		return "-"
	}
	d := time.Since(t)
	if d < 0 {
		d = 0
	}
	switch {
	case d < time.Minute:
		return fmt.Sprintf("%ds", int(d.Seconds()))
	case d < time.Hour:
		return fmt.Sprintf("%dm", int(d.Minutes()))
	case d < 24*time.Hour:
		return fmt.Sprintf("%dh", int(d.Hours()))
	default:
		return fmt.Sprintf("%dd", int(d.Hours()/24))
	}
}
