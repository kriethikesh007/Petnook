# Petnook | Antigravity implementation prompt

Act as a senior frontend engineer and interaction designer working inside the existing Petnook repository. Implement the approved Origami Collection as a responsive, functional frontend. The visual decision is final. Start by inspecting the project and the four supplied images. Then work through the build, integration and verification in order. Continue until the available frontend work is complete.

## 1. Treat the four references as the design specification

Open all four full-resolution files in the accompanying references folder before designing components. If the files are attached separately, use those copies.

- 01-home.png defines the wordmark, brand artwork, palette, header, hero, search and species navigation.
- 02-adopt.png defines discovery, filters, listing density and saved state.
- 03-profile.png defines the gallery, information hierarchy, paper texture and adoption action.
- 04-mobile.png shows three separate phone screens in order. Implement each as its own responsive view. The gutters belong to the presentation.

The desktop references are 1586 × 992. Match the composition, proportions and visual hierarchy at that size. Adjust for other sizes and for live content. Use the images as visual references only. Never flatten a screen into an image, hardcode the example pets in production, or lay transparent controls over a screenshot.

## 2. Preserve the project

Read the current working tree and check for user changes. Work in Petnook_frontend, the existing React and Vite project with JSX. Keep the package manager and conventions found locally. Inspect src/main.jsx, src/App.jsx, styles, Vite configuration, root app.js, Routes, Controller, Middleware and Model. Compare current source with this brief and follow the actual contracts. Keep the existing backend, its dependencies, data, secrets and unrelated work untouched. Avoid rewriting shared styles to fix one page. Use scoped component styles and a small set of shared design tokens.

Map each action to a method, URL, authentication requirement, payload and response shape before connecting it. Keep a single API client. Check the existing /api/auth, /api/users, /api/pets, /api/applications, /api/favorites and /api/admin mounts. Configure the frontend base URL and use a Vite development proxy for /api and any local uploads if required. Follow the server's actual session or token mechanism. Keep secrets out of the client. If a contract is missing or broken, document the specific issue and continue independent work. Never simulate a successful server action.

## 3. Make the artwork a first-class asset

Reproduce the tactile paper aesthetic in 01-home.png. Use matching supplied production assets if present. Otherwise create separate text-free assets using the references as image guidance. Prepare the burgundy folded mark, the dog and cat composition, the four small animal sculptures, the saved heart and the ribbon. Use accurately lit high-resolution cutouts or a clean scene with a seamless powder-blue background. Keep the crisp folds, visible paper grain, soft contact shadows, floppy dog ear, curled kitten tail and the touch between their noses. Preserve that contact at every breakpoint.

If generating the hero asset, use this art direction with 01-home.png as reference.

> A premium still life of two handmade folded-paper sculptures. A large seated burgundy dog on the right inclines its head toward a much smaller blush kitten on the left. Their noses just touch. Soft angled studio daylight, fine paper fibres, realistic creases, subtle shadows on powder blue, slender burgundy ribbon looping into a small heart along the floor. Keep both animals and the kitten's curled tail intact. Isolate the art only. No letters, interface, logo, borders or controls.

Reserve space using aspect ratios. Supply responsive image sizes, preload only the key hero asset, lazy-load below-the-fold art and avoid large runtime graphics dependencies. Keep the wordmark, copy, navigation and interactive controls as real HTML. If art generation is unavailable, use clean, isolated reference artwork where possible and list any assets needing finishing. Never substitute emoji or stock pet photography for brand art.

## 4. Build one consistent visual system

Use the images as the color authority. Starting values are powder blue #DCECF5, deep burgundy #5B1026, warm ivory #FBF7F1 and blush #ECA4AC. Tune them by visual comparison. Pair a high-contrast editorial serif with a true italic for display text and a clean sans serif for controls and body copy. Suggested starting fonts are Bodoni Moda and DM Sans, adjusted for visual match, with appropriate language fallbacks. Use optical spacing, fluid type, thin rules, restrained shadows and generous margins. Keep the distinctive folded corner on the profile. Avoid extra marketing sections, badges, decorative statistics and unrelated themes.

Use one global design across locations. Location controls filter results. Preserve Unicode names, allow long translations, and use locale-aware pluralization and formatting. Display only locations provided by the data. A city string alone cannot establish country, payment currency or coordinates. Confirm the meaning of price before adding currency signs or conversions. If currency is absent, show the supplied amount with a clear currency-unspecified label and document the gap. Offer only working languages in the selector.

## 5. Build and verify the core journey first

**Home.** Transparent header over a continuous blue studio canvas. Folded mark and lowercase petnook at left, Adopt, Rehome and Marketplace centered, locale, Sign in and List a pet at right. Keep the headline “Find each” on line one and “other.” in italic on line two. Use “Meet pets looking for a home, wherever you are.” The desktop search groups All pets, Location and Search in one ivory control. Keep the art on the right and the search clear of it. The ivory species shelf shows Dogs, Cats, Birds and Other with the precise origami animals in the reference. Make each a working filter. Mobile stacks headline, hero art, search and shelf.

**Discovery.** Use the shallow blue header and origami species controls. Provide location, age, gender, filters, supported sorting and working view choices. Keep the two-column horizontal cards on desktop and one column on phones. Show the pet's name, breed if available, age, gender, location, brief owner description, favorite state and profile link. Keep filters in URL search parameters and restore scroll position when returning. Fetch filtered results using supported API parameters. Do not misrepresent filtering one partial page as a complete search.

**Uploaded photos.** Expect dim, grainy, portrait, landscape, low-resolution and cluttered photos. Keep the layout stable using bounded neutral image wells. Preserve aspect ratio, allow full-image viewing and avoid cropping out the animal. Use an origami species fallback with an unavailable-image label for failed media. Keep all essential information outside photos. Never generate substitute listing animals or alter their markings.

**Pet profile.** Match the open ivory paper sheet in 03-profile.png. Provide gallery, thumbnail selection, current image count, keyboard-accessible full view, back to results, save and share with copy-link fallback. Show the correct species sculpture, name, location, age, breed, gender, owner's description and listing-specific action. Use actual data for the owner note. Let the note grow for long text. Use the adoption flow only where supported. Rehoming shows the reason and sale shows the price. Do not invent checkout or messaging.

**Interactions.** A saved heart folds into pink paper. A failed request restores the previous state and explains how to retry. Species controls lift slightly on hover or focus. Use short, subtle transitions for cards and gallery changes. Where layered assets permit, give the hero a single gentle unfolding entrance and restrained pointer response. Keep search usable immediately. No forced intro, scroll hijacking or repeated motion. Respect reduced-motion preferences and make all hover actions work with touch and keyboard.

## 6. Complete the supporting routes in the same design

Connect the existing registration, login, account, favorites, listing creation and editing, owner listings, adoption applications, reporting and available moderation flows. Derive forms and permissions from the server. Only expose supported actions to the appropriate roles. Keep the user's intended destination through sign-in. Provide clear validation, retry, empty, loading, offline and unavailable states. Ask for confirmation before destructive actions.

Check name, species, breed, gender, description, city, ageMonths, listingType, rehomingReason, price and images against the current schemas. Support DOG, CAT, BIRD and OTHER plus ADOPTION, REHOMING and SALE as implemented. Check upload middleware for actual limits. The inspected routes accept the multipart field images and up to five files. Show previews, per-file errors, replacement and removal before submission. Never discard typed data after a failed upload.

Check that GET /api/pets/sent reaches the intended handler. The inspected route order put /:id first. Report any collision and keep the backend unchanged. Keep any sample fixtures isolated to development or tests.

## 7. Verify before handoff

- Compare real screenshots with each reference. Check 1586 × 992, 1440 × 900, 1024 × 768, 390 × 844 and 360 × 800. Fix mismatched proportions, clipping, overlapping controls, horizontal overflow and type hierarchy. Recheck the earlier screens after changes to shared components.
- Exercise search, species selection, back navigation, a saved pet across refresh, opening the gallery, auth return, listing validation and application submission in a safe local test environment. Include zero results, single-photo pets, missing photos, long names, multilingual locations and failed requests. Avoid writes against live accounts or production data.
- Verify visible focus, semantic controls, contrast, screen-reader labels, accessible dialogs, reduced motion and comfortable touch targets. Confirm navigation and every visible action have working outcomes.
- Run the project's lint and production build scripts plus available tests. Report what actually passed, failed or could not be run. Return screenshots, concise local run instructions, changed files, any remaining asset issues and specific backend dependencies. Do not deploy, push or modify remote services.
