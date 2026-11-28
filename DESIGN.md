---
version: alpha
name: Hyderabad Metro
description: A timetable-driven city map with the clarity of station signage.
colors:
  paper: "#F3F2EB"
  panel: "#FAF9F4"
  ink: "#192C2B"
  muted: "#546461"
  rule: "#D8DDD4"
  accent: "#286752"
  accent-pale: "#E4EDE4"
  map-ink: "#15252C"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontWeight: 700
  sans:
    fontFamily: "DM Sans Variable, Arial, sans-serif"
rounded:
  lg: "12px"
components:
  line-button: {}
  network-list: {}
  timeline: {}
  map-key: {}
---

# Hyderabad Metro Design System

## Overview

Use the visual language of metro signage. An off-white information rail frames a dark city map with the three colored corridors as its strongest features. The moving, directional train capsule is the main visual signature. The interface is for exploring the Hyderabad timetable in English with local times in IST.

## Colors

The application shell uses the paper, panel, ink, muted, rule, accent, and accent-pale colors from [index.css](web/src/index.css). The route colors come directly from `routes.route_color`, with a darker tint for line-code buttons to keep the lettering legible. Canvas symbols and map highlights are defined in [layers.js](web/src/metro/layers.js).

## Typography

Use Barlow Condensed for the name of the network and detail headings. Use DM Sans for controls, names, and supporting copy. Show timetables in 24-hour time with tabular numerals. Mark times after midnight with a next-day indicator when they belong to the preceding service day.

## Layout

Keep the map and replay bar together. At desktop widths, place the line filters and scrolling station or train details in the left rail. At widths up to 690 px, put the filters above the map and the network browser below the replay bar.

## Elevation & Depth

Use thin rules and changes in surface tone to separate the header, map, and replay controls. The map legend and camera controls have opaque backgrounds so they remain readable over the basemap.

## Shapes

Use small radii for utility controls and 12 px for the map frame. Hollow circles mark stations, double rings mark interchanges, and colored capsules show train direction.

## Components

Line filters use names and codes as well as color. The station and train lists provide keyboard access to the same details available through the map. The replay uses a native range control and explicit buttons for play, pause, and current time. Honor reduced-motion preferences for camera moves.

## Do's and Don'ts

- Keep minor labels zoom-dependent so the corridor shapes are clear at network scale.
- Describe train positions and arrival times as schedule estimates.
