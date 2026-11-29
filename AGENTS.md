<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Game architecture
- Game rules live in src/game/sim.ts (plain TS, no React/three); the 3D scene and HUD only read its state, so rules stay unit-testable in src/game/sim.test.ts.
- Clone and normalize imported CC0 assets in src/game/Models.tsx; never mutate the cached GLTF scene, so repeated models and skins remain independent.
- Development-only window.__game exposes state, set(Partial<Game>) and sim(seconds); use these plus data-scene-ready to check real riding states without waiting on software WebGL.
- Presentation-only road placement and advance destination lookup live in src/game/presentation.ts; delivery scoring stays in sim.ts so visual guidance cannot change timing rules.
- Mount detailed obstacle clones only near the rider, with separate Suspense boundaries, to bound active models and avoid hiding neighboring obstacles while loading.
- Render legacy curb hazards as cloned fallen-log assets fitted to their existing collision footprint and road pitch; presentation upgrades must not change jump difficulty.
- Solve rider legs against the cloned bicycle's actual pedal transforms and explicitly level foot bones; imported rest-pose foot rotations must not follow calf bend.
- Surface hazards share obstacle dimensions and height/slope sampling with collision rules; a jump recharge is awarded only after a cleared obstacle's rear edge and at most once per obstacle.
- Level selection, world lookup, route length and height profiles live in sim.ts; pass the game's level to all terrain sampling so continuous-world transitions share the simulation's road.
- Two-button controls: Space=Action (direction+Action throws to a locked-on side, otherwise jumps), Shift=Alt (hitch when a lift car is in reach, else sprint); resolveButtons in sim.ts maps them so keyboard and touch share one rule. Input edge state stays per Game.
- Parcel refill gates live in the simulation and collect once on crossing across all road lanes, so high-speed riders cannot skip the refill between frames.
- Zoo habitats are presentation-only roadside exhibits with normalized CC0 animals and individually suspended loading; only nearby exhibits mount to bound mobile geometry.
- All 3D HTML signs use the scene's dedicated overlay portal instead of the Canvas-managed DOM, preventing label cleanup errors during world changes.
- Destination markers are narrow camera-facing 3D arrows, not HTML panels, so they leave the road view clear.
- Speed blur is presentation-only, applied to the Canvas via a frame-updated CSS variable; HUD stays sharp and reduced-motion disables it without altering physics.
- Delivery targets and their markers sit on roadSurfaceHeight (the tessellated road), not raw height(), so they never float or clip on rolling hills; markers pulse but do not bob.
- Street models use absolute station/side keys and station-based variants, loading individually beyond the fog and unloading behind the camera; rotated bounds determine facade setback so recycling never moves visible houses or buries delivery stops, and asset loading cannot hide the road.
- Opening descents share a named height profile in the simulation; All derives offsets from world endpoints so new hills cannot break terrain continuity.
- Animal collision reactions are species-specific simulation sound events emitted only after a grounded hit; the audio mixer selects recordings and preserves mute behavior.
- Ground upright buildings using the maximum tessellated terrain height across their rotated footprint and terrain-following foundation skirts; centre-only placement floats or buries houses on steep grades.
- Uphill tow cars, stopping stations, hitch eligibility and automatic release live in sim.ts; keyboard and touch share a held hitch input, and tow traffic advances only once per simulation step. Each climb has a relay of parked lift cars (TOW_RELAY) that pull out only when the rider is near. Cars ease toward the road edge before stopping while riders retain their riding lane, then release riders with inward collision clearance inside the road so they can pedal past without immunity.
