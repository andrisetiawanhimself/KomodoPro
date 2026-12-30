package k8s

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"sync"

	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
	corev1 "k8s.io/api/core/v1"
	"k8s.io/client-go/kubernetes/scheme"
	"k8s.io/client-go/tools/remotecommand"
)

// ExecEvent is emitted to the frontend xterm.js terminal on "k8s:exec:<sessionID>".
type ExecEvent struct {
	Type string `json:"type"` // "data" | "exit" | "error"
	Data string `json:"data"`
}

type termSizeQueue struct {
	ch chan remotecommand.TerminalSize
}

func (q *termSizeQueue) Next() *remotecommand.TerminalSize {
	sz, ok := <-q.ch
	if !ok {
		return nil
	}
	return &sz
}

type execSession struct {
	cancel    context.CancelFunc
	stdinW    *io.PipeWriter
	sizeQueue *termSizeQueue
	closeOnce sync.Once
}

func (s *execSession) close() {
	s.closeOnce.Do(func() {
		if s.cancel != nil {
			s.cancel()
		}
		if s.stdinW != nil {
			_ = s.stdinW.Close()
		}
		if s.sizeQueue != nil {
			close(s.sizeQueue.ch)
		}
	})
}

// ExecManager manages interactive PTY Pod Exec sessions via Kubernetes SPDY/WebSocket.
type ExecManager struct {
	mu       sync.Mutex
	sessions map[string]*execSession
}

func NewExecManager() *ExecManager {
	return &ExecManager{
		sessions: make(map[string]*execSession),
	}
}

func (m *ExecManager) Start(
	appCtx context.Context,
	cc *ClusterClient,
	sessionID, namespace, pod, container, shell string,
	cols, rows uint16,
) error {
	m.Close(sessionID)

	if shell == "" {
		shell = "/bin/sh"
	}
	if cols == 0 {
		cols = 120
	}
	if rows == 0 {
		rows = 32
	}

	ctx, cancel := context.WithCancel(appCtx)
	stdinR, stdinW := io.Pipe()
	sq := &termSizeQueue{ch: make(chan remotecommand.TerminalSize, 8)}
	sq.ch <- remotecommand.TerminalSize{Width: cols, Height: rows}

	sess := &execSession{
		cancel:    cancel,
		stdinW:    stdinW,
		sizeQueue: sq,
	}

	m.mu.Lock()
	m.sessions[sessionID] = sess
	m.mu.Unlock()

	eventTopic := "k8s:exec:" + sessionID

	// Build SPDY/WebSocket exec request
	cmd := []string{shell}
	if shell == "/bin/sh" {
		// Prefer bash if available inside container, seamlessly falling back to sh
		cmd = []string{"/bin/sh", "-c", "if command -v bash >/dev/null 2>&1; then exec bash; else exec sh; fi"}
	}

	req := cc.Clientset.CoreV1().RESTClient().Post().
		Resource("pods").
		Name(pod).
		Namespace(namespace).
		SubResource("exec").
		VersionedParams(&corev1.PodExecOptions{
			Container: container,
			Command:   cmd,
			Stdin:     true,
			Stdout:    true,
			Stderr:    true,
			TTY:       true,
		}, scheme.ParameterCodec)

	stdoutWriter := &wailsStreamWriter{appCtx: appCtx, topic: eventTopic}

	go func() {
		defer func() {
			m.Close(sessionID)
		}()

		exec, err := remotecommand.NewSPDYExecutor(cc.RESTConfig, http.MethodPost, req.URL())
		if err != nil {
			// Fallback to WebSocket executor
			exec, err = remotecommand.NewWebSocketExecutor(cc.RESTConfig, http.MethodGet, req.URL().String())
			if err != nil {
				wailsruntime.EventsEmit(appCtx, eventTopic, ExecEvent{
					Type: "error",
					Data: fmt.Sprintf("Failed to initialize exec executor: %v\r\n", err),
				})
				return
			}
		}

		err = exec.StreamWithContext(ctx, remotecommand.StreamOptions{
			Stdin:             stdinR,
			Stdout:            stdoutWriter,
			Stderr:            stdoutWriter,
			Tty:               true,
			TerminalSizeQueue: sq,
		})
		if err != nil && ctx.Err() == nil {
			wailsruntime.EventsEmit(appCtx, eventTopic, ExecEvent{
				Type: "error",
				Data: fmt.Sprintf("\r\n[Exec disconnected: %v]\r\n", err),
			})
			return
		}

		wailsruntime.EventsEmit(appCtx, eventTopic, ExecEvent{
			Type: "exit",
			Data: "\r\n[Session closed]\r\n",
		})
	}()

	return nil
}

func (m *ExecManager) WriteInput(sessionID, data string) error {
	m.mu.Lock()
	sess, ok := m.sessions[sessionID]
	m.mu.Unlock()
	if !ok {
		return fmt.Errorf("exec session %q not found", sessionID)
	}
	_, err := io.WriteString(sess.stdinW, data)
	return err
}

func (m *ExecManager) Resize(sessionID string, cols, rows uint16) {
	m.mu.Lock()
	sess, ok := m.sessions[sessionID]
	m.mu.Unlock()
	if !ok || cols == 0 || rows == 0 {
		return
	}
	select {
	case sess.sizeQueue.ch <- remotecommand.TerminalSize{Width: cols, Height: rows}:
	default:
	}
}

func (m *ExecManager) Close(sessionID string) {
	m.mu.Lock()
	sess, ok := m.sessions[sessionID]
	if ok {
		delete(m.sessions, sessionID)
	}
	m.mu.Unlock()
	if ok && sess != nil {
		sess.close()
	}
}

func (m *ExecManager) CloseAll() {
	m.mu.Lock()
	all := make([]*execSession, 0, len(m.sessions))
	for id, s := range m.sessions {
		all = append(all, s)
		delete(m.sessions, id)
	}
	m.mu.Unlock()
	for _, s := range all {
		if s != nil {
			s.close()
		}
	}
}

type wailsStreamWriter struct {
	appCtx context.Context
	topic  string
}

func (w *wailsStreamWriter) Write(p []byte) (int, error) {
	if len(p) > 0 {
		wailsruntime.EventsEmit(w.appCtx, w.topic, ExecEvent{
			Type: "data",
			Data: string(p),
		})
	}
	return len(p), nil
}
