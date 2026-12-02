package assembly

import (
	"math"
	"taverna/backend/internal/modelasset"
	"testing"
)

func TestHandsFollowBothBodies(t *testing.T) {
	for _, x := range []float64{0.492, 0.425} {
		for _, sign := range []float64{-1, 1} {
			target := "right_hand"
			if sign > 0 {
				target = "left_hand"
			}
			point := modelasset.AssemblyPoint{ID: target, Position: modelasset.Vector3{sign * x, 0.732, 0.047}}
			body := ResolvedPlacement{Slot: "body", AssetPoints: []modelasset.AssemblyPoint{point}, WorldTransform: Transform{Position: [3]float64{2, 3, 4}, Rotation: [3]float64{23, 41, 67}, Scale: 1.8}}
			gear := ResolvedPlacement{Slot: "gear", AttachmentPoint: target, AssetPoint: modelasset.AssemblyPoint{ID: "grip", Position: modelasset.Vector3{0, 0.8, 0}}, UserTransform: Transform{Scale: 0.7}}
			placements := []ResolvedPlacement{gear, body}
			attachHandsToBody(placements, 1.5)
			got := applyTransform([3]float64(gear.AssetPoint.Position), placements[0].WorldTransform)
			want := applyTransform([3]float64(point.Position), body.WorldTransform)
			for i := range got {
				if math.Abs(got[i]-want[i]) > 0.0002 {
					t.Fatalf("%s: grip %v != palm %v", target, got, want)
				}
			}
		}
	}
}
