package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	app, err := NewApp()
	if err != nil {
		log.Fatalf("Failed to initialize KomodoPro: %v", err)
	}

	err = wails.Run(&options.App{
		Title:            "KomodoPro v1.2.6 — Kubernetes Operations Management & Deployment Orchestrator",
		Width:            1280,
		Height:           760,
		MinWidth:         960,
		MinHeight:        620,
		Frameless:        true,
		WindowStartState: options.Maximised,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		BackgroundColour: &options.RGBA{R: 2, G: 26, B: 50, A: 1},
		OnStartup:        app.startup,
		OnShutdown:       app.shutdown,
		Windows: &windows.Options{
			WebviewIsTransparent: false,
			WindowIsTranslucent:  false,
		},
		Bind: []interface{}{
			app.ClusterAPI,
			app.ResourceAPI,
			app.StreamAPI,
			app.SettingsAPI,
		},
	})
	if err != nil {
		log.Fatal(err)
	}
}
