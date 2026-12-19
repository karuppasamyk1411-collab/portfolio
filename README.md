# Cyber Planet Portfolio

An interactive portfolio built with Three.js and Vite. Live: <https://karuppasec.co.uk>

| Page | What it is |
| --- | --- |
| `index.html` | The portfolio: a 3D SOC desk, CRT screens, live-looking security logs, project case studies |
| `world.html` | A tiny cyber planet you drive around in a neon rover; each landmark opens part of the CV |
| `robot.html` | (opened from the **3D World** chooser) A Mr. Robot fan world: walk a cartoon character through a high-rise apartment in a rainy night city |
| `drive.html` | (Long drive button in My Earth) A night motorway out of Newcastle in a 520d-style saloon, through traffic at speed, with a behind-the-car and a driver's-seat camera |
| `space.html` | (opened from the **3D World** chooser) Space flight: fly a ship through a neon solar system with NOVA as copilot, land on all eight planets and drive across them, or enter the planets that open this CV |
| `/admin` | A content editor that exists only on your own computer (see below) |

## 1. Quick start

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>. On a fresh clone, add your content first (next section).

| Command | What it does |
| --- | --- |
| `npm run dev` | Local server with live reload |
| `npm test` | Checks the admin page's file editing and access rules |
| `npm run build` | Builds the website into `dist/` |
| `npm run preview` | Serves the built website |
| `npm run deploy` | Builds and publishes to Cloudflare |

## 2. Add your content

Some personal files are deliberately **left out of git** (see `.gitignore`):

| File | What it is | What to do |
| --- | --- | --- |
| `.env` | All the text: name, role, about, experience, projects, skills, contact links | Copy `.env.example` to `.env` and fill it in |
| `public/me.jpg` | Profile photo (portfolio page and planet world) | Add your own, or leave `VITE_PHOTO` empty |
| `public/og.jpg` | Link preview image, 1200×630 | Add your own |
| `public/wazuh/` | Pictures used in project case studies | Add pictures and reference them from a case study |
| `public/voice/` | NOVA's recorded lines | Optional; see the Mr. Robot world section below |

Keep your own backup of `.env` and `public/`: git does not have them.

Rules for `.env`:

- Only keys starting with `VITE_` are read, and **every value ends up on the public website**.
  Never put passwords, API keys, tokens or a phone number in it.
- Long text, HTML and lists go inside backticks `` `...` ``. Lists are JSON, so keep `[ ] { } ,` and `"quotes"` exact.
- Don't use the `$` character.
- `VITE_SITE_URL` must be your real domain, or link previews point to the wrong place.

## 3. Edit with the admin page

```bash
npm run dev      # then open http://localhost:5173/admin
```

**First time:** the page asks you to set up sign-in. Add the setup key it shows to an authenticator app (Google
Authenticator, Microsoft Authenticator, Authy or 1Password: *Add account → Enter a setup key*), choose a password of at
least 12 characters, and type the 6-digit code. After that, every visit needs **the password and a fresh code**.

- Sessions last 8 hours or until you press **Sign out**. A code works only once.
- Five wrong tries lock sign-in for 15 minutes.
- Your password is stored only as a salted hash, in `.admin-auth.json` on this computer (git ignores it).
- **Lost your phone or password?** Run `npm run admin:reset`, then open `/admin` to set it up again.

Once in, you can add, edit, reorder, show/hide or delete projects, write case studies, and edit any other value.
Case study text: `## Heading` starts a section, `![caption](folder/picture.jpg)` adds a picture from `public/`, and every
other line is a bullet point. Saving writes `.env` and keeps the previous version in `.env.backup`. Publish with
`npm run deploy`.

The admin page is not part of the build, so it does not exist on the live site, and it refuses requests that don't come
directly from your computer. A hidden project is not displayed, but its text is still inside the built files, so don't
treat it as private.

## 4. Publish

The build puts the `.env` values and the files in `public/` into `dist/`, so **deploy from your own machine**:

```bash
npm run deploy
```

The first time, Cloudflare's `wrangler` tool asks you to sign in. For other hosts, run `npm run build` and upload `dist/`.

> **If Cloudflare shows a failed build after `git push`:** that build runs from GitHub, which has no `.env`, so it stops
> on purpose rather than publish a blank site. In Cloudflare, open **Workers & Pages → your project → Settings → Builds**
> and disconnect the repository. `npm run deploy` keeps working.

For your own domain, edit `routes` in `wrangler.jsonc` (or remove it to use the free `*.workers.dev` address).

## 5. How to play

### Planet world (`world.html`)

| Action | Keys |
| --- | --- |
| Drive | `W` `A` `S` `D` or arrows |
| Boost / jump / reset | `Shift` / `Space` / `R` |
| Next section | `N`, or number keys `1`–`7` |
| Look / zoom | Drag / scroll |

Touch screens get a joystick plus Boost and Jump buttons.
`world.html?play#projects` (or `#about`, `#skills`, `#experience`, `#certs`, `#contact`) starts at that section.

### Long drive (`drive.html`)
W accelerates, S brakes, A / D change lane, Shift is sport mode (up to 270 km/h), C (or a double-click) switches between
the view behind the car and the driver's seat. UK rules: you drive on the left and overtake in the right-hand lane.
Overhead signs point to Newcastle, the Tyne Bridge, Gateshead and Durham. Engine and wind sound can be switched off.

### Space flight (`space.html`)
You start in orbit around Earth, which is home: pressing E near it opens your own planet (`world.html`, with the land,
the landmarks and a **rocket on the launch pad** that flies you back out to space). W / S fly forward and back, A / D
strafe, drag or the arrow keys steer, Space and C go up and down, Shift boosts, and E lands, enters or launches. The NAV
list warps to the Sun, the eight planets or the black hole.

- **Planets:** the other seven can be landed on and driven across, each with its own gravity. Every planet also shows
  one part of the portfolio on an info card (`src/space/info.js`, read from your own content); the small planets around
  Earth open the matching section of your planet.
- **The Sun:** fly into it, then step out as a person onto a platform inside the plasma.
- **The black hole:** its gravity pulls ships in; crossing the edge puts you on a platform inside it, where a glowing gate
  leads to the **multiverse**, a void of bubble universes. Each bubble opens another world on this site (My Earth, the Mr.
  Robot apartment and rooftop, the Projects landmarks, the portfolio); one leads home.
- **NOVA:** the AI copilot's lines are in `src/space/lines.js`; after changing them, re-record with
  `node scripts/record-voice.mjs <piper.exe> <voice.onnx>`.

`space.html?at=mars` parks you at a planet and `?land=mars` puts you on its surface. `?debug` exposes the flight state for testing.

### Mr. Robot world (`robot.html`)

| Action | Keys |
| --- | --- |
| Walk / run | `W` `A` `S` `D` / hold `Shift` |
| Turn / look | Left and right arrows / drag |
| Sit, sleep or use the lift | `E`, or the red button |
| Wave | `F` |
| Close the panel | `Esc` |

Press **Take the tour** and NOVA holds the character's hand and leads him round every room; any walk key or button
takes control back. She explains your background, skills, every project and your history in detail, built from `.env`;
`N` or **Next** skips ahead. Or pick a place in the bottom bar and the character walks there. Rooms: den (About, Contact), server room (Skills),
arcade (one cabinet per project), office (Experience), trophy room (Certifications), bedroom, balcony, rooftop and
one hidden room. **NOVA**, an anime-style guide, walks with you and answers a few set questions; she is scripted, not a live AI.
Her voice is off until you switch it on. It plays the recordings in `public/voice/` (kept out of git) and falls back to
the browser's speech for any line without one.

The recordings use the openly released voice **Jenny (Dioco)**, an Irish voice which must be credited wherever it is
used (the page does this). After changing your name, projects or her lines, record them again. You need ffmpeg, the
[Piper](https://github.com/rhasspy/piper/releases) tool (release `2023.11.14-2`) and the
[Jenny voice](https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/en/en_GB/jenny_dioco/medium) from its `v1.0.0`
release, both the `.onnx` file and its `.json`:

```bash
node scripts/record-voice.mjs path/to/piper.exe path/to/en_GB-jenny_dioco-medium.onnx
```

An out-of-date recording is skipped rather than played. Set `VITE_NICKNAME` in `.env` to choose what she calls you.
To use someone else's recordings instead, replace the `.mp3` files and delete `public/voice/lines.json`. Only use a
voice you have permission to use.

`robot.html?at=projects` starts at that place (`about`, `skills`, `experience`, `certs`, `contact`, `bedroom`,
`rooftop`, `roof`).

## 6. Where things are

```
index.html, world.html, robot.html, space.html   the four pages
admin/                               local content editor and its tests
src/data.js                          reads your content from .env
src/portfolio/                       portfolio page
src/*.js                             planet world (landmarks.js places the buildings)
src/robot/                           Mr. Robot world
src/space/                           space-flight world (planets, flight, landing surfaces, NOVA's lines)
src/realism.js                       reflections and contact shadows shared by the 3D worlds
  main.js        walking, camera, rooms, lift
  house.js       walls, windows, rooms, rooftop
  bedroom.js     bedroom, balcony, city towers
  nightcity.js   sky, flying cars, androids, signs
  person.js      the cartoon character and its animations
  anime.js       NOVA's body and animations
  assistant.js   NOVA's behaviour and what she says
  voice.js       how she sounds (recordings or browser speech)
scripts/record-voice.mjs             records her lines
  stations.js    where you stand to open each section
  content.js     what each panel says
```

The Mr. Robot world is a fan tribute, not affiliated with the show or its makers. The quote in the bedroom is from
Kevin Mitnick's *The Art of Deception*.
