# AKASH

An interactive developer portfolio with one persistent 3D world and a scroll-driven perspective camera. The vertical flight path takes inspiration from [The Race to Save Space](https://www.santiarcusa.com/united-nations), and the opening’s typography and lighting take inspiration from [Oakley × Axiom Space](https://www.oakley.com/en-us/l/axiom-space).

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Run `npm run build` for a production build and `npm run preview` to serve it locally.

## Edit portfolio details

Update the project URLs and the `contact` object in `src/content.ts`. Empty URLs display as pending. With an email address configured, the contact form opens a prefilled draft in the visitor’s email app. While the address is pending, the form copies the draft to the clipboard or downloads it as a text file when clipboard access is unavailable.

`src/flight/route.ts` defines the camera positions, look targets, and roll along two Catmull–Rom splines. GSAP ScrollTrigger maps the page to that route. Planet rotation, weather, asteroids, nebulae, and the astronaut keep moving on a separate frame clock. The viewport reduces render resolution when the frame rate drops and uses the static layout for reduced motion or when WebGL 2 is unavailable.

Earth uses the [NASA Scientific Visualization Studio Blue Marble map](https://svs.gsfc.nasa.gov/2915/) and a separate [NASA Earth Observatory cloud composite](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/). The Moon uses the [NASA CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/). The local lunar WebP packs the LROC color map into RGB and the LOLA elevation map into alpha.

The astronaut uses [NASA and Michael D. Carbajal’s Extravehicular Mobility Unit](https://science.nasa.gov/3d-resources/extravehicular-mobility-unit/). The browser model simplifies the mesh, bakes contact shading into vertex colors, and updates the materials for the live lighting and visor reflections. The finale renders a stylized [Milky Way](https://www.jpl.nasa.gov/images/pia10748-our-milky-way-gets-a-makeover-artist-concept/) with procedural stars and a density atlas for the ray-marched dust and gas.

## Artwork

The built-in ImageGen tool created the static fallback artwork at `public/space/hero.webp` and `public/space/astronaut.webp`.

### Hero planet prompt

Use case: photorealistic-natural. Asset type: focal planet artwork for a premium immersive dark developer portfolio website. Generate a wide 3:2 cinematic NASA / IMAX-quality deep-space frame. A single enormous terrestrial exoplanet with sharp, detailed, rocky icy terrain, dark blue obsidian and fine silvery violet patterns, textured cracks, huge sweeping surface cloud systems. The entire circular disk is visible, precisely centered, diameter 78% of the image height, with margin top and bottom. This is one large isolated globe. Directional light from upper right makes the upper-right hemisphere glow lavender-white and ultraviolet electric blue; its left and lower sides fall into soft dark navy shadow but keep surface detail. Razor-thin luminous lavender atmospheric limb. Behind it, a faint dusty violet nebula in a wide diagonal band, a few extremely fine tiny pinprick stars, with outer margins almost black (#05050d). Add one refined, faint, very slender elliptical orbital ring of scattered icy purple dust tilted from lower left to upper right, passing in front of the bottom quarter and behind the upper-right rim. Avoid large foreground flares and heavy haze. Rich deep midnight-blue / cool lavender only. The globe is realistic, extraordinarily detailed, stately and clean, with contrast and visual depth. No typography, no text, no symbols, no labels, no watermark. This is website production artwork.

### Astronaut prompt

Use case: photorealistic-natural. Asset type: astronaut scene for a cinematic deep space portfolio's About section. A photorealistic full-body lone astronaut in a detailed white/silver modern EVA spacesuit slowly free-floating in a slight diagonal pose (head upper right and knees tucked, feet toward lower left), with layered textured life support hardware and glossy indigo visor reflecting violet stars. Wide 3:2 composition, astronaut centered, whole body fits and occupies most of the height. Very dark black-navy (#060610) at every outer edge so the image blends into the site. Sparse tiny stars and a subtle hazy violet nebula behind astronaut only, softly illuminated. Lavender-violet light from the upper right and soft blue bounced light from lower left. Strong silhouette, dramatic physically realistic lighting. A quiet sense of weightlessness, high-end realistic editorial sci-fi still. No planet, words, logo, badges, watermarks, or border.
