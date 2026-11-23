# Faster, richer riding
- [x] Steepen downhill pacing and add a short standing sprint with recovery.
- [x] Upgrade road surfaces, scenery, lighting, rider animation and chase camera.
- [x] Verify riding and sprint rules plus desktop/mobile rendering.

# Road readability and obstacle detail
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
- [ ] Inspect zoo appearance and phone overlap/smoothness on real hardware: sandbox screenshots repeatedly time out despite ready scenes and successful interactions.

# Clear markers, wild dogs and speed blur
- [x] Replace floating destination labels with narrow glowing 3D arrows that turn green in throwing range.
- [x] Add wild-dog packs in every world, with fair committed lunges; encounter, movement and collision tests pass.
- [x] Blur the 3D scene progressively from 90 to 120 km/h, leaving HUD/controls sharp and honoring reduced-motion. Browser checks at 843px and 393px confirm computed blur, input wiring and inventory updates, with no errors or overflow.
- [ ] Visually inspect arrows, dogs and blur during fully loaded riding: sandbox asset requests finish without errors, but the scenery readiness check stalls and screenshots show the loading screen; needs real-device confirmation.
