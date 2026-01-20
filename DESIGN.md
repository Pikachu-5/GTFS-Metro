---
version: alpha
name: Hyderabad Metro
description: A station atlas with the clarity of a printed metro map.
colors:
  page: "#F3F4EE"
  surface: "#FFFDF8"
  ink: "#1D302D"
  muted: "#52645E"
  rule: "#DCE2D9"
  accent: "#23634F"
  selected: "#E6EEE5"
  map: "#E8ECE7"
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
  station-time-picker: {}
  map-key: {}
  timetable: {}
  walkthrough: {}
---

# Hyderabad Metro Design System

## Overview

Treat the page like a station atlas. The three corridors carry the color on a pale basemap, with hollow station rings marking places to look up. Use English for the interface and IST for the timetable.

## Colors

The shell uses the CSS custom properties in [index.css](web/src/index.css) as its runtime palette. The route colors come directly from `routes.route_color`. The map uses the surface, ink, and accent colors in [layers.js](web/src/metro/layers.js) for station rings, labels, and selection.

## Typography

Use Barlow Condensed for the name of the network and detail headings. Use DM Sans for controls, names, and supporting copy. Show timetables in 24-hour time with tabular numerals. Mark times after midnight with a next-day indicator when they belong to the preceding service day.

## Layout

Put the line filters above the map and the timetable controls below it. Keep the station directory beside the map on desktop and below it up to 680 px. Open departures in the same directory and put the time picker under the departure heading.

## Elevation & Depth

Use thin rules and changes in surface tone to separate the header, map, and station directory. The map legend and camera controls have opaque backgrounds so they remain readable over the basemap.

## Shapes

Use small radii for utility controls and 12 px for the map frame. Hollow circles mark stations, double rings mark interchanges, and route-colored train capsules point in the direction of travel.

## Components

Line filters use names and codes as well as color. The station list provides keyboard access to the same details available through the map. The station detail uses a native time field for another departure time, with a button to return to the current time. Honor reduced-motion preferences for camera moves.

The timetable has a range input, play and pause, and a Now button. Show the date when the feed has different daily schedules. Train markers are visible by default, and the visibility switch is saved in browser storage.

The walkthrough spotlights the line filters, map, timetable, and station directory in order. Open it automatically after the map finishes loading and save its first display in browser storage. Use a native dialog to contain keyboard focus and return focus to Help on close. Help opens the walkthrough again from step one.

## Do's and Don'ts

- Keep minor labels zoom-dependent so the corridor shapes are clear at network scale.
- Label departure times as timetable data in IST.
