package bindings

import (
	"context"

	"KomodoPro/internal/k8s"
	"KomodoPro/internal/storage"
)

type StreamAPI struct {
	ctx     context.Context
	manager *k8s.Manager
	logs    *k8s.LogStreamManager
	exec    *k8s.ExecManager
	audit   *storage.AuditRepo
}

func NewStreamAPI(manager *k8s.Manager, logs *k8s.LogStreamManager, exec *k8s.ExecManager, audit *storage.AuditRepo) *StreamAPI {
	return &StreamAPI{
		manager: manager,
		logs:    logs,
		exec:    exec,
		audit:   audit,
	}
}

func (a *StreamAPI) SetContext(ctx context.Context) {
	a.ctx = ctx
}

func (a *StreamAPI) StartLogStream(streamID, clusterID string, targets []k8s.LogTarget, tailLines int64, follow bool) error {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return err
	}
	a.logs.Start(a.ctx, cc, streamID, targets, tailLines, follow)
	return nil
}

func (a *StreamAPI) StopLogStream(streamID string) {
	a.logs.Stop(streamID)
}

func (a *StreamAPI) StartExecSession(sessionID, clusterID, namespace, pod, container, shell string, cols, rows uint16) error {
	cc, err := a.manager.GetClient(clusterID)
	if err != nil {
		return err
	}
	if err := a.exec.Start(a.ctx, cc, sessionID, namespace, pod, container, shell, cols, rows); err != nil {
		return err
	}
	a.audit.Record(clusterID, namespace, "EXEC_OPEN", "Pod", pod, "Container: "+container)
	return nil
}

func (a *StreamAPI) SendExecInput(sessionID, data string) error {
	return a.exec.WriteInput(sessionID, data)
}

func (a *StreamAPI) ResizeExecSession(sessionID string, cols, rows uint16) {
	a.exec.Resize(sessionID, cols, rows)
}

func (a *StreamAPI) CloseExecSession(sessionID string) {
	a.exec.Close(sessionID)
}
