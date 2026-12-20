# Project memory

## Product intent & audience

- Vite + React streaming/media web app ("Binge"-style) with Movies and TV content.
- Movies section previously only showed trailers; now movies should play directly (not just trailers). TV shows still play trailers.

## Brand personality & voice

- Persian-language user-facing product; assistant communicates in Persian. UI wording includes both English labels ("Watch Now", "Play Movie") and localized copy.

## Visual design & UX direction

- Hero banner has a primary action button ("Watch Now") plus a secondary "Play Trailer" option.
- Details modal exposes playback actions ("Play Movie" primary, trailer/vidlist as secondary), keeping list browsing and trailer views intact.

## Decisions, constraints & rationale

- Movie playback: embed full movies via iframe `https://bingeapi.st/embed/movie/{tmdbId}` (width/height 100%, allow autoplay/fullscreen/PiP/encrypted-media).
- TMDB numeric id is extracted from existing internal IDs shaped like `tmdb:movie:27205`; embed URL built per movie automatically.
- Earlier infra fixes (still relevant): aligned dependency versions across package.json/lockfile to fix engine-blocked installs; added type-check command. Pipeline: install → typecheck → production build; all pass. Non-blocking warnings (old Node support, bundle size) accepted.
- Never hardcode credentials or embed secrets; iframe URL is public and takes only the TMDB id.

## Open questions & assumptions

- TV embed format unknown (likely `/embed/tv/{id}/{season}/{episode}`?) — TV still plays trailers until the user provides the format.
- Bundle size and Node/engine version policy still unresolved.
- Broader feature roadmap beyond movie playback not yet specified.