# Adulting : LifeSim RPG — Art Guide

## Target style

- Detailed 32×32-inspired gameplay sprites with crisp hard-edged pixels.
- Use nearest-neighbour scaling. Never blur sprites when enlarged.
- Keep silhouettes readable before adding clothing detail.
- Use a dark, tasteful interface with colourful environments and clear contrast.
- Environmental art may be more detailed than sprites, but should retain deliberate pixel clusters and limited smoothing.
- Reserve 64×64-style detail for introductions, story scenes, and larger activity views when 32×32 loses character identity.

## Character rules

- Aina, Hakim, and Mei require separate transparent assets rather than one cropped sheet.
- Faces remain simplified and featureless.
- Preserve job identity through outfit, colour, posture, and carried objects.
- Reusable pose categories: idle, sleep, relax, work, study, exercise, social, travel/service.
- Activity scenes layer a transparent pose over a location background.
- V0.3.3 temporarily omits character overlays from room and activity scenes when no perspective-matched pose exists. A clean background is preferable to a floating or pasted-on character.
- V0.4 must define named scene anchors such as bed, desk, door, counter, exercise zone, and social seat. Each supported pose must share the room's ground line, scale, perspective, and lighting direction.
- Furniture interactions require purpose-built transparent overlays or a composed scene variation; generic standing sprites must not be forced onto beds, chairs, or desks.

## Location rules

- Every main location needs a dedicated interior or environment.
- Current locations: Home, Workplace, College, Gym, Bank, Insurance, Café & Park, Airport.
- Scene images preload when the game starts and render as real image elements with a loading fallback.
- The map and immediately needed character assets load first. Other interiors warm progressively after the page becomes idle.
- Time-of-day changes use colour grading while preserving readable locations and hotspots.

## Layout rules

- No functional bottom bar beneath the map.
- Map overlays must preserve visible space for hotspots.
- Notifications occupy a bounded top-left map area.
- Clock stays top-centre; campaign progress stays top-right.
