package project

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"taverna/backend/internal/catalog"
	"taverna/backend/internal/database"
	"taverna/backend/internal/modelasset"
	"taverna/backend/internal/testutil"
)

func TestValidateAssemblyAssetPlacementsAcceptsMatchingAssetPoint(t *testing.T) {
	config := configWithPlacement(catalog.AssemblyPlacement{
		ID:              "placement-1",
		Slot:            "gear",
		AttachmentPoint: "right_hand",
		AssetPointID:    "grip",
		AssetID:         "asset-1",
		Transform:       catalog.AssemblyTransform{Scale: 1},
	})
	assets := map[string]modelasset.ModelAsset{
		"asset-1": {
			ID:   "asset-1",
			Slot: "gear",
			AssemblyPoints: []modelasset.AssemblyPoint{{
				ID:       "grip",
				Label:    "Grip",
				Position: modelasset.Vector3{0, 0, 0},
				Rotation: modelasset.Vector3{0, 0, 0},
			}},
		},
	}

	if err := validateAssemblyAssetPlacements(config, assets); err != nil {
		t.Fatalf("validateAssemblyAssetPlacements() error = %v", err)
	}
}

func TestValidateAssemblyAssetPlacementsRejectsSlotMismatch(t *testing.T) {
	config := configWithPlacement(catalog.AssemblyPlacement{
		ID:              "placement-1",
		Slot:            "gear",
		AttachmentPoint: "right_hand",
		AssetPointID:    "origin",
		AssetID:         "asset-1",
		Transform:       catalog.AssemblyTransform{Scale: 1},
	})
	assets := map[string]modelasset.ModelAsset{
		"asset-1": {
			ID:             "asset-1",
			Slot:           "head",
			AssemblyPoints: []modelasset.AssemblyPoint{{ID: "origin", Label: "Origin"}},
		},
	}

	err := validateAssemblyAssetPlacements(config, assets)
	if err == nil {
		t.Fatal("expected slot mismatch to fail")
	}
	if !strings.Contains(err.Error(), `from slot "head" as slot "gear"`) {
		t.Fatalf("error = %q", err.Error())
	}
}

func TestValidateAssemblyAssetPlacementsRejectsUnknownAssetPoint(t *testing.T) {
	config := configWithPlacement(catalog.AssemblyPlacement{
		ID:              "placement-1",
		Slot:            "gear",
		AttachmentPoint: "right_hand",
		AssetPointID:    "blade_tip",
		AssetID:         "asset-1",
		Transform:       catalog.AssemblyTransform{Scale: 1},
	})
	assets := map[string]modelasset.ModelAsset{
		"asset-1": {
			ID:             "asset-1",
			Slot:           "gear",
			AssemblyPoints: []modelasset.AssemblyPoint{{ID: "grip", Label: "Grip"}},
		},
	}

	err := validateAssemblyAssetPlacements(config, assets)
	if err == nil {
		t.Fatal("expected unknown asset_point_id to fail")
	}
	if !strings.Contains(err.Error(), `unknown asset_point_id "blade_tip"`) {
		t.Fatalf("error = %q", err.Error())
	}
}

func TestValidateAssemblyAssetPlacementsAllowsEmptyAssetPoint(t *testing.T) {
	config := configWithPlacement(catalog.AssemblyPlacement{
		ID:              "placement-1",
		Slot:            "gear",
		AttachmentPoint: "right_hand",
		AssetID:         "asset-1",
		Transform:       catalog.AssemblyTransform{Scale: 1},
	})
	assets := map[string]modelasset.ModelAsset{
		"asset-1": {
			ID:             "asset-1",
			Slot:           "gear",
			AssemblyPoints: []modelasset.AssemblyPoint{{ID: "grip", Label: "Grip"}},
		},
	}

	if err := validateAssemblyAssetPlacements(config, assets); err != nil {
		t.Fatalf("validateAssemblyAssetPlacements() error = %v", err)
	}
}

func TestValidateAssemblyAssetsChecksHandAnchors(t *testing.T) {
	ctx := t.Context()
	pool := testutil.Database(t)
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	if err := database.RunMigrations(ctx, pool, "../../migrations", logger); err != nil {
		t.Fatal(err)
	}
	catalogService, err := catalog.NewService()
	if err != nil {
		t.Fatal(err)
	}
	const bodyID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	const gearID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
	_, err = pool.Exec(ctx, `INSERT INTO model_assets
 (id,label,slot,attachment_point,file_name,content_type,format,size_bytes,storage_path,assembly_points)
 VALUES ($1,'Body','body','body_core','body.obj','text/plain','obj',1,'/test/body.obj','[]'),
        ($2,'Staff','gear','right_hand','staff.obj','text/plain','obj',1,'/test/staff.obj','[{"id":"grip"}]')`, bodyID, gearID)
	if err != nil {
		t.Fatal(err)
	}
	handler := NewHandler(nil, catalogService, modelasset.NewRepository(pool), logger)

	for _, hand := range []string{"right_hand", "left_hand"} {
		t.Run(hand, func(t *testing.T) {
			for _, tt := range []struct {
				name      string
				withBody  bool
				hasAnchor bool
				wantOK    bool
			}{
				{"missing_anchor", true, false, false},
				{"missing_body", false, true, false},
				{"matching_anchor", true, true, true},
			} {
				t.Run(tt.name, func(t *testing.T) {
					points := []modelasset.AssemblyPoint{{ID: "body_core"}}
					if tt.hasAnchor {
						points = append(points, modelasset.AssemblyPoint{ID: hand})
					}
					raw, err := json.Marshal(points)
					if err != nil {
						t.Fatal(err)
					}
					if _, err := pool.Exec(ctx, "UPDATE model_assets SET assembly_points=$2::jsonb WHERE id=$1", bodyID, string(raw)); err != nil {
						t.Fatal(err)
					}
					config := catalogService.Catalog().Defaults
					config.Assembly.Placements = []catalog.AssemblyPlacement{{
						ID: "gear-placement", Slot: "gear", AssetID: gearID,
						AttachmentPoint: hand, AssetPointID: "grip",
						Transform: catalog.AssemblyTransform{Scale: 1},
					}}
					if tt.withBody {
						config.Assembly.Placements = append(config.Assembly.Placements, catalog.AssemblyPlacement{
							ID: "body-placement", Slot: "body", AssetID: bodyID,
							AttachmentPoint: "body_core", AssetPointID: "body_core",
							Transform: catalog.AssemblyTransform{Scale: 1},
						})
					}
					response := httptest.NewRecorder()
					if ok := handler.validateAssemblyAssets(response, ctx, config); ok != tt.wantOK {
						t.Fatalf("validation=%v, want %v: %s", ok, tt.wantOK, response.Body.String())
					}
					if tt.wantOK {
						if response.Body.Len() != 0 {
							t.Fatalf("unexpected response: %s", response.Body.String())
						}
						return
					}
					if response.Code != http.StatusBadRequest {
						t.Fatalf("status=%d, want 400: %s", response.Code, response.Body.String())
					}
					var payload map[string]string
					if err := json.Unmarshal(response.Body.Bytes(), &payload); err != nil {
						t.Fatal(err)
					}
					for _, fragment := range []string{"requires body anchor", "gear-placement", hand} {
						if !strings.Contains(payload["error"], fragment) {
							t.Fatalf("expected %q in error, got %q", fragment, payload["error"])
						}
					}
				})
			}
		})
	}
}

func configWithPlacement(placement catalog.AssemblyPlacement) catalog.CharacterConfig {
	return catalog.CharacterConfig{
		SchemaVersion: 1,
		Assembly: catalog.AssemblyConfig{
			Placements: []catalog.AssemblyPlacement{placement},
		},
	}
}
