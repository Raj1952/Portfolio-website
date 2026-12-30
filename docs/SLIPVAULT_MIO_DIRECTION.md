# SLIPVAULT × MIO: Memories in Orbit — Art Direction & Reference Sheet

> **Asset Policy:** This sheet documents publicly available design principles, visual language, palettes, and official reference links for ***MIO: Memories in Orbit*** (Douze Dixièmes / Focus Entertainment) and ***Lunar Crypt*** (Tangerine Slice Games). **Do NOT extract, scrape, download, or bundle copyrighted third-party sprites, textures, models, audio, or maps.** Every asset shipped in SLIPVAULT must be 100% original procedural/hand-authored artwork.

## Official Reference Links (Study Only)
- **MIO: Memories in Orbit (Steam):** https://store.steampowered.com/app/1672810/MIO_Memories_in_Orbit/
- **Focus Entertainment — MIO Overview:** https://www.focus-entmt.com/en/games/mio-memories-in-orbit
- **Creative Bloq — Art Style & Tech Breakdown (Douze Dixièmes):** https://www.creativebloq.com/ (search *MIO: Memories in Orbit ligne claire watercolor*)
- **Soundtrack Composer:** Nicolas Gueguen (*Kid Katana Records* — lo-fi ambient textures + ethereal choral voices)
- **Lunar Crypt (Steam):** https://store.steampowered.com/ (search *Lunar Crypt* by Tangerine Slice Games)

---

## Core Visual Pillars (Why MIO × Slipvault Fits Like Magic)

| Pillar | *MIO: Memories in Orbit* Principle | SLIPVAULT Original Execution |
|--------|-----------------------------------|------------------------------|
| **Linework** | European *bande dessinée* **ligne claire** — clean, confident ink outlines with dynamic parallax cross-hatching | Procedural crisp ink outlines + directional diagonal cross-hatching textures baked into `tileset.ts` shadow faces & recessed walls |
| **Material Feel** | **Watercolor washes on matte paper** — soft pigment bleeds, subtle paper grain, zero sterile plastic neon | Subtle offscreen **paper-grain overlay** + soft translucent pigment bleed gradients on skies, platforms, and fog layers |
| **Theme** | **"Techno-magic"** aboard a drifting, decaying colossal ark (*The Vessel*) where nature reclaims forgotten machinery | Eight drifting suspended observatory vaults overtaken by glowing spores, creeping vines, rusted brass conduits, and silent AI caretakers |
| **Protagonist** | Agile silent android whose **glowing prehensile hair-tendrils act as limbs** (grapple, whip, spider-like wall/ceiling cling, expressive weight transfer) | **VESP-0 / KAI-0** reimagined as a porcelain-masked celestial wanderer with **6 multi-stranded luminous fiber-optic hair-tendrils** that *physically reach out and grip walls/ceilings*, stretch taut during dashes, whip dramatically during Mid-Air Turns, and cradle the turn-charge pearl! |
| **NPCs** | Melancholic, poetic, organic silhouettes (caretakers, scholars, merchants) — zero boxy generic robots | Curved-cloak, antlered/hooded, lantern-bearing, spore-dusted Caretakers & wandering archivists with distinct breathing, gaze-tracking, and subtle reactions |
| **UI & Typography** | Minimalist **ivory / ink / gold** harmony that never overwhelms the illustration | Quiet hairline HUD, crisp parchment-and-ink Atlas map, zero chunky dashboard cards |
| **Audio** | Nicolas Gueguen's **lo-fi pulse + ambient synths + ethereal wordless choir** | Procedural Web Audio blending soft tape-warmed plucked strings/marimba, breathy choral sine-formant pads, airy vessel wind, and delicate chime cues |

---

## The Hair-Tendril Limb System (Signature Feature)
Instead of a static sprite rotating 90° against walls:
- **6 procedural IK/Verlet hair-tendrils** anchored at the crown/back of the masked head:
  - **Attached on Wall / Floor / Ceiling:** 2–3 tendrils *extend forward and latch physically* onto the real masonry edge like spider/fiber limbs (micro-jittering gently when settling!).
  - **Dash Anticipation (1–2 frames):** Tendrils coil tightly back behind the mask.
  - **Full-Speed Zero-G Flight:** Tendrils stream into sleek luminous fiber-optic arcs behind the body, shifting hue with velocity.
  - **Mid-Air Turn:** A sharp whip-snap arc radiates across all 6 tendrils (`#7cf7ff` cyan → ivory-gold flash), visibly carrying the turn's momentum.
  - **Impact / Landing:** Tendrils flare outward and slap softly against the stone surface, scattering watercolor pigment motes/spores.
  - **Charge Indicator (Diegetic):** When Mid-Air Turn is ready, tiny luminous pearl nodes shimmer along the tendrils; when spent, they dim softly to slate-violet until re-latched.

---

## Eight Blended Vault Biomes (Painterly *MIO* Palettes)
1. **The Quiet Threshold (`gate`)** — Sunlit parchment, warm ochre stone, muted sage moss, faded brass *(safe intro, movement)*
2. **Vermilion Concourse (`vermilion`)** — Muted rose-terracotta lacquer, charcoal ink hatching, warm gold leaf *(Mid-Air Turn shrine, timed blades)*
3. **Overgrown Cistern (`jade`)** — Deep petrol-teal water, seafoam watercolor mist, pale coral blooms, mossy basalt *(moving blades, waterfalls)*
4. **The Hanging Foundry (`foundry`)** — Burnished sienna copper, dusty plum shadows, glowing apricot vents *(crunching iron, lasers, wedges)*
5. **Moonlit Archive (`archive`)** — Powder-indigo paper, silver ink filigree, dusty lavender light wells *(paired non-looping runes, keys)*
6. **The Hollow Observatory (`observatory`)** — Deep Prussian night, luminous ice-cyan rings, pale amber starlight *(echo seeker, sentries)*
7. **The Fracture (`fracture`)** — Inked obsidian, muted magenta/teal watercolor rift bleeds, drifting shards *(high-mastery combos)*
8. **The Apex Heart (`vault`)** — Luminous ivory alabaster, starry slate void, antique gold astrolabe rings *(3-Core alignment finale)*

---

## Live Bugfixes Already Applied (2026-12-29)
- Fixed blocked downward arrow blocks (`D`) in `vermilion_3` and `fracture_1` (`tower/game/world.ts`).
- Eliminated direct line-of-sight rune portal ping-pong loops in `archive_1`, `archive_2`, and `fracture_2` (`tower/game/world.ts`), and hardened rune triggers in `tower/game/engine.ts` (`dashDir !== null`, `0.45 s` cooldown, `dist > 40` re-arm, restores `midAirReady`).
- Fixed abrupt upside-down air-freeze room entries (`checkRoomExit` in `tower/game/engine.ts`) by carrying forward `dashDir` momentum smoothly into the next chamber whenever unobstructed.
