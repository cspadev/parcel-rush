# Faster, richer riding
- [x] Make lift cars pull over before stopping and release riders with safe inward clearance; 59 tests pass, including both sides in every world, and live Shift hitch/stop/pedal-past reads back zero damage. Visual capture still times out in software WebGL; hardware appearance remains unverified.
- [x] Ground upright houses across their full terrain footprint, including background buildings.
- [x] Add an uphill section and hold-to-hitch cars that stop before or at the crest.
- [x] Test terrain/hitch rules: 55 tests pass; live keyboard hitch reads back HOLDING ON, 65 km/h and zero cargo damage.
- [ ] Verify house appearance and complete live driver-stop/phone flow; sandbox software WebGL repeatedly stalls screenshots and browser checks, so hardware verification remains necessary.
- [x] Steepen downhill pacing and add a short standing sprint with recovery.
- [x] Upgrade road surfaces, scenery, lighting, rider animation and chase camera.
- [x] Verify riding and sprint rules plus desktop/mobile rendering.

# Road readability and obstacle detail
- [x] Replace block-shaped curb obstacles with detailed CC0 fallen logs fitted to the same footprint and road pitch; 57 rule/control/placement tests pass and build OK.
- [ ] Check fallen-log appearance on hardware: live riding state loads, but both desktop and phone screenshot captures stall in software WebGL.
- [x] Make center-line paint follow the road surface without raised geometry.
- [x] Replace primitive obstacles with detailed CC0 models.
- [x] Add earlier delivery guidance and visible destination markers.
- [x] Raise high-speed jumps and allow clearing cars at full speed.
- [x] Verify desktop/mobile rendering and marker visibility, successful phone delivery, and jump rules; real-device smoothness remains unverified.

# Speed-scaled hops and fresh hazards
- [x] Reduce ordinary hops and reserve car-clearing height for high speed.
- [x] Recharge sprint once per successfully jumped obstacle.
- [x] Add shallow stream crossings and loose gravel patches.
- [x] Correct pedal contact and foot orientation; verify rules and a live stream jump with zero damage and sprint restored. Phone screenshot check timed out; real-device feel remains unverified.

# Mobile controls and selectable worlds
- [x] Add a single auto-aim throw action and simplify phone action buttons.
- [x] Add City, Zoo, Village and All selections, with All joining the worlds continuously.
- [x] Add countryside models and distinct zoo/village road surfaces and scenery.
- [x] Verify selection, throwing, continuous transitions and phone overflow; synthetic phone Throw delivers successfully and the UI reads back inventory.

# Zoo habitats and approachable deliveries
- [x] Add fenced elephant and giraffe habitats along the zoo route; both asset requests and exhibit labels load without errors.
- [x] Add visible automatic parcel refill stops every 600m; crossing restores inventory once at any lane or speed.
- [x] Make one-button throws forgiving, preserve precise bullseye bonuses, save unmatched parcels, and aim parcel flight at the destination; simulation and live keyboard/phone-event checks pass.
- [x] Inspect zoo appearance and phone layout in the live software-rendered preview; touch delivery and audio levels verified.

# Clear markers, wild dogs and speed blur
- [x] Replace floating destination labels with narrow glowing 3D arrows.
- [x] Add wild-dog packs in every world, with fair committed lunges; encounter, movement and collision tests pass.
- [x] Blur the 3D scene progressively from 90 to 120 km/h, leaving HUD/controls sharp and honoring reduced-motion. Browser checks at 843px and 393px confirm computed blur, input wiring and inventory updates, with no errors or overflow.
- [ ] Check wild-dog animation, speaker balance and real-device frame rate on hardware; sandbox checks cannot establish feel or sound quality.

# Weather, reactions and checkpoint pressure
- [x] Replace the destination arrow with a tall animated magenta/cyan glow marker.
- [x] Cycle sunshine, rain and thunderstorms with wet roads, lightning and weather audio.
- [x] Move speed blur from 90–120 km/h to 110–140 km/h.
- [x] Make pedestrians yell and vehicles honk on close passes without repeating every frame.
- [x] Add visible checkpoint countdowns and compact low-time warnings; test expiry and checkpoint extension.
- [x] Verify desktop/mobile layout, weather transitions, reactions, checkpoint rules and rendering; 38 tests pass and touch delivery reads back correctly.
- [x] Replace crude zoo trees with detailed CC0 foliage, denser roadside placement and matching lighting/materials.

# Stable houses and clear mailboxes
- [x] Anchor houses and trees at permanent world stations instead of shifting them as the rider advances.
- [x] Keep actual rotated building bounds behind delivery stops in City, Village and All.
- [x] Run placement regressions and inspect live City/desktop and Village/phone-size rides; 39 tests and both delivery readbacks pass, with mailboxes visibly clear of buildings.
- [x] Inspect remaining primitive obstacle rendering: curbs use a plain box, streams/gravel use textured planes, while other obstacle types use imported models; identified to the user without changing gameplay.

# Animal reactions and downhill worlds
- [x] Play distinct animal sounds once on collision, without sounding on cleared jumps; recorded dog bark and comic bird squawk, synthesized goose honk.
- [x] Add steep fast downhill stretches to Zoo and Village, preserving continuous All transitions.
- [x] Test collision sounds and downhill speeds; 45 tests pass, live Zoo/Village rides reach about 126/130 km/h while coasting, collision playback and nonzero audio output confirmed, and desktop/phone-size screenshots inspected. Sound quality and device smoothness require hardware.
