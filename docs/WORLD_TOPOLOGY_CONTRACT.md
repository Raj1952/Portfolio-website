# SLIPVAULT World Topology Contract (Tier 0 Frozen)

## Core Structural Rules (Enforced by `world-check.mjs`)
1. **24 Interconnected Chambers across 8 Biomes** (`6×4` atlas grid, 3 rooms per biome).
2. **NO 4-Door Grid Spam!**
   - **Maximum 0–2 rooms** in the entire game may have 4 exits.
   - Most rooms have **2 or 3 deliberate, architecturally distinct exits**, with **dead-end sanctums / alcoves** holding Cores, Shards, or shortcuts.
3. **Asymmetric Architectural Silhouettes (`archetype` + `atlasBounds`):**
   - Every room uses solid outer masonry to carve distinct internal geometry:
     - `vestibule` — grand stepped entry hall
     - `shaft` — tall narrow vertical chimney with wall-to-wall climbs
     - `bridge` — sweeping horizontal aqueduct / span over an abyss
     - `cistern` — flooded vaulted basin with stone piers & coral arches
     - `vault` — cramped, moody low-ceilinged subterranean chamber
     - `gallery` — cantilevered stepped library/nave
     - `cathedral` — high-arched landmark hub
     - `sanctum` — intimate quiet shrine/Core alcove
     - `alcove` — secret tucked relic chamber
4. **Doorway Vestibule Arrival Contract:**
   - Every `RoomExit` defines `targetTx`, `targetTy`, and `targetAttach`.
   - Upon crossing a doorway, the engine guides VESP gracefully inside the destination's arrival vestibule (`<= PHYSICS.VESTIBULE_MAX_TILES`) and **brakes cleanly onto a real physical receiving surface (`dashDir = null`, `midAirReady = true`)** — NEVER blasting uncontrollably through 2–3 rooms, NEVER floating upside-down in midair!
5. **ONE Unified Save & Fast-Travel Anchor (`kind: 'waystone'`):**
   - ZERO duplicate `lantern` + `moongate` pairs anywhere in the world!
   - Every biome features 1 iconic Waystone (8–10 total across the Vessel, including `gate_1` start, `vermilion_1` shrine hub, and `vault_3` finale).
6. **Bug-Zero Mechanisms:**
   - Every arrow (`U`/`D`/`L`/`W`) has `>= 3` clear purposeful tiles and zero infinite opposing loops.
   - Every paired rune (`rune_red`/`rune_jade`) has **NO shared X or Y axis** (zero ping-pong LOS loops).
   - Every static spike, retractable spike, pressure spike, and sentry is flush-mounted on solid masonry matching visual + collision orientation.
   - Every `RoomDef` has a unique `landmark` focal prop and grounded/suspended props (`suspended: true` draws a real cord/chain upward to solid stone).
7. **Organic NPCs & Story Integration:**
   - `g1_keeper` (Orin — `gate_1`), `v1_keeper` (Orin — `vermilion_1`), `a1_carto` (Pell — `archive_1`), `f1_mechanic` (Taro — `foundry_1`), `j1_courier` (Mina — `jade_1`), `o1_guardian` (The Pale Choir — `observatory_1`), `va3_guardian` (The Pale Choir — `vault_3`).
   - 6 Memory Shard relics: `g2_relic`, `j2_relic`, `f3_relic`, `a2_relic`, `o2_relic`, `fr3_relic`.
   - 3 Memory Cores: `tide` (`jade_3`), `lunar` (`archive_3`), `zenith` (`fracture_3`).
   - 3 Core Cradles (`pedestal`): `ped_tide`, `ped_lunar`, `ped_zenith` in `vault_3`.
   - 1 Mid-Air Turn Dais (`shrine_turn`): `v1_shrine` in `vermilion_1`.
