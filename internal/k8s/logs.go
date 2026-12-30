package k8s

import (
	"bufio"
	"context"
	"fmt"
	"strings"
	"sync"

	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
	corev1 "k8s.io/api/core/v1"
)

// LogTarget identifies a pod (and optional container) to stream logs from.
type LogTarget struct {
	Namespace string `json:"namespace"`
	Pod       string `json:"pod"`
	Container string `json:"container"`
}

// LogLineEvent is emitted to the frontend over Wails Events.
type LogLineEvent struct {
	Pod       string `json:"pod"`
	Container string `json:"container"`
	Timestamp string `json:"timestamp"`
	Level     string `json:"level"` // "error" | "warn" | "info"
	Line      string `json:"line"`
	System    bool   `json:"system,omitempty"`
}

// LogStreamManager manages active single-pod and multi-pod log streams.
type LogStreamManager struct {
	mu      sync.Mutex
	streams map[string]context.CancelFunc
}

func NewLogStreamManager() *LogStreamManager {
	return &LogStreamManager{
		streams: make(map[string]context.CancelFunc),
	}
}

func (m *LogStreamManager) Stop(streamID string) {
	m.mu.Lock()
	cancel, ok := m.streams[streamID]
	if ok {
		delete(m.streams, streamID)
	}
	m.mu.Unlock()
	if ok && cancel != nil {
		cancel()
	}
}

func (m *LogStreamManager) StopAll() {
	m.mu.Lock()
	cancels := make([]context.CancelFunc, 0, len(m.streams))
	for id, c := range m.streams {
		cancels = append(cancels, c)
		delete(m.streams, id)
	}
	m.mu.Unlock()
	for _, c := range cancels {
		if c != nil {
			c()
		}
	}
}

// Start begins concurrent log streaming for 1..N pods and emits lines on "k8s:log:<streamID>".
func (m *LogStreamManager) Start(
	appCtx context.Context,
	cc *ClusterClient,
	streamID string,
	targets []LogTarget,
	tailLines int64,
	follow bool,
) {
	m.Stop(streamID)

	ctx, cancel := context.WithCancel(appCtx)
	m.mu.Lock()
	m.streams[streamID] = cancel
	m.mu.Unlock()

	if tailLines <= 0 {
		tailLines = 300
	}

	eventTopic := "k8s:log:" + streamID

	for _, t := range targets {
		target := t
		go func() {
			opts := &corev1.PodLogOptions{
				Container:  target.Container,
				Follow:     follow,
				TailLines:  &tailLines,
				Timestamps: true,
			}
			req := cc.Clientset.CoreV1().Pods(target.Namespace).GetLogs(target.Pod, opts)
			stream, err := req.Stream(ctx)
			if err != nil {
				if ctx.Err() == nil {
					wailsruntime.EventsEmit(appCtx, eventTopic, LogLineEvent{
						Pod:       target.Pod,
						Container: target.Container,
						Level:     "error",
						Line:      fmt.Sprintf("[stream error] %v", err),
						System:    true,
					})
				}
				return
			}
			defer stream.Close()

			scanner := bufio.NewScanner(stream)
			// Increase max token size to 1MB for long JSON log lines
			scanner.Buffer(make([]byte, 64*1024), 1024*1024)

			for scanner.Scan() {
				if ctx.Err() != nil {
					return
				}
				raw := scanner.Text()
				ts, msg := splitK8sTimestamp(raw)
				wailsruntime.EventsEmit(appCtx, eventTopic, LogLineEvent{
					Pod:       target.Pod,
					Container: target.Container,
					Timestamp: ts,
					Level:     detectLogLevel(msg),
					Line:      msg,
				})
			}
		}()
	}
}

func splitK8sTimestamp(raw string) (string, string) {
	idx := strings.IndexByte(raw, ' ')
	if idx > 15 && idx < 40 && strings.Contains(raw[:idx], "T") {
		return raw[:idx], raw[idx+1:]
	}
	return "", raw
}

func detectLogLevel(line string) string {
	upper := strings.ToUpper(line)
	switch {
	case strings.Contains(upper, "ERROR") || strings.Contains(upper, "FATAL") ||
		strings.Contains(upper, "PANIC") || strings.Contains(upper, "EXCEPTION") ||
		strings.Contains(upper, "SEVERE") || strings.Contains(upper, "FAIL"):
		return "error"
	case strings.Contains(upper, "WARN"):
		return "warn"
	default:
		return "info"
	}
}
