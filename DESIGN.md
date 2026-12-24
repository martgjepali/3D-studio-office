---
name: Mart Gjepali
description: A miniature studio with a brass-edged control station.
colors:
  ivory: "#fffaf1"
  wheat: "#f4dfbb"
  coffee: "#392c24"
  midnight: "#121929"
  enamel: "#222820"
  parchment: "#fff2d5"
  walnut: "#281908"
  brass: "#c09348"
  amber: "#fac67d"
  focus: "#fca947"
  pine: "#316252"
  track: "#776e57"
  ink: "#302715"
  panel-title: "#fff5df"
  panel-copy: "#f0ebdd"
typography:
  display:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontSize: "clamp(24px, 2.07vw, 40px)"
    fontWeight: 700
    lineHeight: 1.04
  role:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontSize: "clamp(15px, 1.24vw, 24px)"
    fontWeight: 500
  menu:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontSize: "clamp(17px, 1.35vw, 24px)"
    fontWeight: 650
  label:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontSize: "clamp(14px, 1.12vw, 20px)"
    fontWeight: 600
  reading:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontSize: "clamp(16px, 1.15vw, 21px)"
    fontWeight: 600
  title:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontSize: "32px"
    fontWeight: 700
  heading:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontSize: "19px"
    fontWeight: 700
  body:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontWeight: 400
    lineHeight: 1.55
  destination:
    fontFamily: "Rethink Sans Variable, sans-serif"
    fontSize: "18px"
    fontWeight: 400
rounded:
  station: "50px"
  panel: "24px"
  control: "12px"
  track: "20px"
  label: "2em"
  circle: "50%"
spacing:
  reading-gap: "10px"
  menu-gap: "16px"
  section: "24px"
  panel: "clamp(22px, 4vw, 36px)"
components:
  menu:
    textColor: "{colors.ivory}"
    typography: "{typography.menu}"
  station:
    rounded: "{rounded.station}"
    padding: "0 12px"
    textColor: "{colors.ink}"
    typography: "{typography.reading}"
  auto-track:
    backgroundColor: "{colors.track}"
    rounded: "{rounded.track}"
    width: "50px"
    height: "28px"
    padding: "3px"
  auto-track-checked:
    backgroundColor: "{colors.pine}"
  dialog:
    backgroundColor: "{colors.enamel}"
    textColor: "{colors.panel-title}"
    rounded: "{rounded.panel}"
    width: "min(480px, 92vw)"
  destination:
    typography: "{typography.destination}"
    padding: "15px 0"
    width: "100%"
  destination-hover:
    textColor: "{colors.amber}"
  close:
    size: "44px"
    rounded: "{rounded.circle}"
---

# Design System: Mart Gjepali

## Overview

**Creative North Star: "The Miniature Studio"**

The cutaway office occupies the center of the screen. Pale oak shelves and warm plaster frame the desk, lamps pick out the brass hardware, and the round window opens onto a changing valley.

The controls borrow those materials. A cream instrument panel sits below the room. The developer walks between the furniture and collects three stars to turn on the string lights. Opening a section brings a dark enamel panel forward.

**Key Characteristics:**

- A single wide room with a desk, fireside armchair with a leg rest and coffee bar around a circular view of the valley
- Gold stars and a single interaction hint
- Warm brass edges around cream and dark enamel surfaces

## Colors

### Primary

Brass outlines the station. Amber marks dialog subheadings and hovered destinations. The brighter orange focus outline stays visible over the scene.

### Secondary

Pine fills the Auto track when enabled. The resting track uses muted brown.

### Neutral

Dark coffee brown surrounds the room by day and midnight blue darkens it at night. Ivory and wheat distinguish the name from the role. Use dark ink on cream for the station. Enamel supports warm white titles and softer body copy.

## Typography

Rethink Sans Variable carries every text role with a sans-serif fallback. The name uses tight leading and a slight horizontal stretch (1.06). The role sits just below it with a 0.32em margin.

The Menu weight falls between the name and station readings. In dialogs, generous paragraph leading separates longer text from the compact headings. Navigation rows use regular weight with right arrows.

## Layout

An orthographic camera fits the projected room corners inside the available canvas. Visitors can orbit the open sides and zoom from 76% to 240%. Reserve screen space for the identity, star count, camera tools and environmental controls.

The desktop station spans 56.87vw within 760–1040px bounds. Portrait layouts use a two-column station and bring the zoom, reset and help buttons up beside the star count. Short landscape screens use a 46px station with text-only readings.

## Elevation & Depth

**The Brass Rim Rule.** Give the station a pale inner highlight, a bronze lower edge and a soft cast shadow so its thickness reads against the floor.

The station combines `inset 0 0 0 2px #fff6d8, 0 3px 0 #7b5425, 0 7px 14px #21150452`. A deeper shadow (`0 20px 65px #0f0a05a6`) and a 6px backdrop blur isolate the dialog.

## Shapes

The window and control buttons are round. The station moves from a 50px radius in a single row to 24px in two rows, matching the dialog. A fine gold border follows the dialog perimeter.

## Components

- **Menu** pairs text with two horizontal strokes. Hover turns the trigger gold. Dialog navigation offers the same destinations as the room.
- **Studio** combines Blender furniture with original Three.js meshes, lights and animated joints. The figure keeps toy proportions below an illustrated portrait head. Hit testing follows the camera. WASD and arrow keys follow the screen axes. A single contextual hint sits below the room. Plain cream plaster covers both walls.
- **Fireside** bar appears above the hint while Mart sits by the fire. It uses the dark enamel of the camera tools, and the item in use turns pine. As the logs run out the flames shrink, gutter and leave cooling embers. The firewood marker then glows ember orange until a log is added.
- **Preview page** is the sample site on the right monitor. The name, in deep dawn blue National Park capitals, stands in the sky behind a separate ridge layer.
- **Mart OS** brings the camera to the monitor faces. The left screen contains the editor and files, and the right screen shows the live preview. Compact displays use a Desktop and Preview switch. Back to studio restores the game view.
- **Station** groups Time, Weather and Season with previous and next chevrons. Pressing a reading advances it. Manual changes switch Auto off. A translucent brown wash marks hover.
- **Auto** slides a cream thumb 22px to the right on the standard track. The track turns pine and the switch reports its checked state.
- **Dialog** opens at up to 480px wide and 88dvh tall. The close button receives focus. Thin dividers separate destinations, which turn amber on hover.

Buttons use a 3px focus outline with 3px clearance. Reduced motion limits idle motion, freezes weather particles and suppresses the star burst.

### Loading screen

The round brass window from outside, on the page background of the hour. The sun rises and the brass rim fills with real download progress, under "Opening the studio" and a percentage. When the first frame is drawn, the view clears and the window grows past the edges of the screen. The name and Menu stay usable throughout, the other controls arrive with the room, and a failed load offers "Try again". Reduced motion cuts straight to the room.

## Do's and Don'ts

### Do:

- **Do** allow direct access to the portfolio via the menu at any time.
- **Do** keep the station below the scene and stack its icons above their text in portrait.

### Don't:

- **Don't** replace playable geometry with pre-rendered imagery.
- **Don't** rely on color alone to show whether Auto is enabled.

