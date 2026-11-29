# Parcel Rush

I want to create a 3D bicycle delivery game about risk and speed, inspired by the classic arcade Paperboy. The player rides a bike, dodges funny obstacles, and delivers packages while experiencing roller-coaster pacing shifts.

Locked:
- Visual style & perspective: Modern 3D third-person chase camera positioned close behind the rider, featuring dynamic banking on turns, downhill camera drops, speed lines, and comic slapstick flair matching the attached concept visual.
- Core Controls:
  - Steering: A/D or Left/Right arrow keys (or A/D keys) to lean and weave between lanes, sidewalks, and hazards.
  - Speed & Braking: W to pedal/accelerate, S to brake or skid. Downhill segments have steep gravity acceleration reaching high speeds (60-80+ km/h).
  - Bunny Hop / Jump: Spacebar to hop over curbs, park benches, fountains, fallen fruit, and low obstacles.
  - Quick-Snap Parcel Toss: Q key to toss left, E key to toss right.
  - Delivery Timing: Glowing targets (mailboxes, shop porches, zoo kiosks) with a color-coded sweet spot timing window. Hitting Q/E in the green zone triggers a clean bullseye with a satisfying chime, point pop-up, and tip multiplier. Throwing mid-bunny hop awards an "Airborne Stunt Toss" double bonus. Mistimed throws trigger comic sound effects (shattering flowerpots, fence clangs).
- Risk & Multiplier System:
  - Near-misses with cars, pedestrians, runaway lawnmowers, and animals build the Risk Multiplier.
  - Collisions damage the bike and package cargo, resetting the combo streak.
- Track & Roller-Coaster Pacing Zones:
  - Zone 1: Steep Downhill Boulevard – high-speed reflex dodging through traffic and cross streets.
  - Zone 2: Town Plaza & Fountain – technical precision hops over fountain steps and curb ledges.
  - Zone 3: Riverdale Park – winding dirt paths, sprinklers, and aggressive geese.
  - Zone 4: The Zoo Shortcut – hilarious chaos dodging escaped flamingos, rolling fruit carts, and banana peels.
  - Zone 5: Final Delivery Drop – express alley finish line for top tips.
- HUD Elements:
  - Speedometer (km/h) with high-speed heat gauge.
  - Risk Multiplier & Delivery Combo counter.
  - Package inventory & tip earnings tracker.
  - Damage meter.

Open:
- Complete Three.js 3D game engine setup with responsive physics, smooth camera damping, collision detection, and procedural/zoned track generation.
- Audio synthesis or Web Audio API sound effects (bike chain clicking, wind rush, package toss swoosh, clean bullseye chime, crash sounds).
- Game state loop: Start Screen, Level Route Run, Game Over / Victory Summary (showing Top Speed, Tips Earned, Perfect Deliveries, and Risk Score), and instant restart.
- On-screen touch controls overlay for mobile and tablet players alongside keyboard controls.

build a real working app, not a clickable prototype; the screen and kit files show layout, content and look (a wireframe's, structure only) and are never code to copy. The screens are the moments the user designed, not the whole product. Before building, walk through each flow as its user would and design what the pictures leave out, as a product designer would for this product: the steps a flow needs to finish and how the app responds to what the user does, including the moments its users will actually run into, like waiting on something or finding nothing yet. Add nothing a user of this product would never meet, and keep an app the user wants simple, simple. Never leave a step the product's core flows need as "coming soon", unless the brief says the user chose to. Where such a step needs an outside service, build every part up to it and say in your reply what's left to connect. Fill product gaps only, never a look the design set: an added step reuses the UI kit's tokens, chrome and parts and the nearest designed screen's layout, with no new visual direction. Look at every screen's picture before writing code; design.md says which picture or sheet holds each screen. Open the UI kit's shells and parts HTML for the header, tab bar, composer and components, not only its tokens. Use each finished screen's copy exactly as design.md lists it; never invent copy for one. A wireframe under design.md's Wireframes gives structure only: build it in the design's look, as design.md says. The screens' photos are placeholders for the mockups only: replace every photo design.md lists with the user's own upload for it, else as design.md says (a photo without people re-composed with imagegen--edit_image from it as a reference, a photo of people generated from its brief and never from the photo), and ship no set photo or its URL. For a design that came with no design.md, every photo on assets.lovable.dev or images.unsplash.com is a set photo: replace it with the user's own upload for it, else a new image generated for its slot, any person in it one who doesn't exist, never from the photo or a picture showing it. Build and check each screen at the canvas it was drawn at: phone 393×764, tablet landscape 1133×744, tablet portrait 744×1133, desktop 1280×832. After building, screenshot the app at those sizes and states, compare each finished screen with its picture, and fix every visual difference you didn't choose; check a wireframe's screen against its structure, never its grey look. End your reply with "Changed from the mockups": each deliberate change and why, and "Added beyond the mockups": each step, state or interaction you built that no screen shows.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c400441c-1f5b-4132-ae86-696e2a893513).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
