---
name: "Happy's Foundation"
description: "The approved public website design, grounded in the published homepage and shared stylesheet."
colors:
  ink: "#302e2a"
  paper: "#ffffff"
  secondary-copy: "#54514c"
  hero-action: "#585248"
  footer-text: "#e9e4da"
typography:
  homepage-display:
    fontFamily: "Mansalva, sans-serif"
    fontWeight: 400
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Caudex, Georgia, serif"
    fontSize: "16px"
  hero-action:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "11px"
rounded:
  hero-action: "10px"
components:
  hero-action:
    backgroundColor: "{colors.hero-action}"
    textColor: "{colors.paper}"
    typography: "{typography.hero-action}"
    rounded: "{rounded.hero-action}"
    padding: "10px 19px"
---

## Overview

Humanitarian futurism expressed through sophisticated institutional and editorial design. The approved site balances credibility and warmth through an orderly navigation, distinct typographic roles, and close animal photography. Give each section a clear purpose and enough space to read comfortably. Carry the visitor between sections through pacing, alignment, and the established progression of backgrounds.

The approved homepage and production-facing HTML and CSS at `f20b50b` are the visual references. Follow the seven-step workflow in `AGENTS.md` for approved changes to appearance or behavior. The sampled values above describe the public homepage. Page-specific styles govern other routes. Local concepts and redesign plans are exploratory.

## Colors

White and pale neutral checkerboard fields frame the homepage. Warm charcoal anchors text and the footer, muted copy supports the hierarchy, and the warm dark hero button gives the primary action a clear edge. Preserve the existing checkerboard and color progression across sections. Read the final cascade in `styles.css` for the specific surface before using a value.

## Typography

Mansalva gives the homepage title its handwritten character. Caudex supports editorial reading, and DM Sans serves compact interface text such as the hero action. Fahkwang is also part of the shared stylesheet's type vocabulary. Keep each route's existing font assignments and hierarchy. In the Browser, the homepage title resolved to 69.12 px at 1280 px, 60 px at 768 px, and 49.92 px at 390 px. These are viewport samples of the existing responsive rule.

## Layout

On wider screens the homepage places its headline and action on the left, with the tabby photograph extending to the right edge and aligned to the checkerboard. Below the existing 700 px breakpoint the copy and full-width photograph stack. The homepage moves from this lead into guidance and involvement links, then photographic features and a dark footer. Preserve those differences in layout and density. Use the framed desktop navigation and existing collapsed navigation at smaller widths.

## Elevation & Depth

The hero uses a photo mask to transition into the checkerboard, horizontally on wider screens and vertically in the stacked layout. Fine rules, tonal fields, and photography establish depth. Preserve the existing transitions, hover feedback, and reduced-motion behavior in `styles.css`.

## Shapes

The checkerboard, editorial fields, and photographs establish a largely rectilinear structure. The homepage hero action uses modest rounding. Retain existing borders and component shapes where they help group content or identify a control.

## Components

- **Header and footer.** Preserve the approved logo, desktop navigation and dropdowns, collapsed navigation, and grouped footer links.
- **Hero and feature photography.** Use documentary-style animal images with intentional crops, descriptive alt text, and source records in `IMAGE-SOURCES.md`. The homepage tabby is credited stock photography.
- **Calls to action and guidance.** Preserve the existing visual distinction between primary actions and supporting links. Keep keyboard focus visible and existing controls semantically intact.

## Do's and Don'ts

- Preserve approved typography, palette, images, checkerboard progression, and section compositions. Use targeted refinements when explicitly approved.
- Use intentional whitespace and varied editorial compositions. Avoid excessive section gaps, repeated layouts, generic AI styling, excessive rounded cards, unnecessary gradients, and decorative badges or labels.
- Keep interactions purposeful and motion restrained. Preserve the existing photo transitions and reduced-motion alternatives.
- Keep mission copy specific and concise. Avoid repeated mission statements and unsupported claims or statistics.
