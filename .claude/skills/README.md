# Claude Code skills for Meridian

Claude Code loads these automatically. Type `/<name>` to call one directly.

| Skill | Use it for | Source (MIT) |
|---|---|---|
| brainstorming | Before building any new feature | obra/superpowers |
| writing-plans | Turning a spec into step-by-step tasks | obra/superpowers |
| systematic-debugging | Any bug or failing test | obra/superpowers |
| spec-driven-development | Writing a spec for the next milestone | addyosmani/agent-skills |
| idea-refine | Stress-testing a rough idea | addyosmani/agent-skills |
| security-and-hardening | Auth, RLS, public links, invites | addyosmani/agent-skills |
| design-taste-frontend | UI that doesn't look generic (asset library left out) | Leonxlnx/taste-skill |
| caveman | Short replies to save tokens: `/caveman`, "stop caveman" | JuliusBrussee/caveman |
| logo-design | Logos, app icons, favicons: a gallery of 5+ simple SVG ideas to pick from, then the final SVG. Its "house style" notes are the author's; Meridian's colours are midnight and indigo | GKjohns/logo-design-skill |

## Video (ads, promos, launch films)

Apache 2.0; each folder carries its LICENSE. Both render with Node + FFmpeg + headless Chrome on the machine running Claude Code.

| Skill | Use it for | Source (Apache 2.0) |
|---|---|---|
| video-shotcraft | Product promo built from real Meridian screens: 124 shot cards, the Ink Press template, beat sync, SFX and BGM (Remotion). Start here for a Meridian ad | Vincentwei1021/video-shotcraft (demo videos and README images left out) |
| hyperframes | HTML-to-video: launch films, explainers, vertical clips, captions. Read first for any HyperFrames video | heygen-com/hyperframes |
| hyperframes-cli | Init, preview, check and render HyperFrames projects | heygen-com/hyperframes |
| hyperframes-registry | ~450 ready-made blocks: titles, transitions, captions, charts | heygen-com/hyperframes |
| media-use | Voiceover, music, footage, avatars for a video | heygen-com/hyperframes |
| style-sampling | Match the look of a reference | heygen-com/hyperframes |
| reverse-any-video | Recreate a reference ad's structure | heygen-com/hyperframes |
| slideshow | Animated slides to video | heygen-com/hyperframes |
| figma | Pull frames from Figma into a video | heygen-com/hyperframes |
| remotion-to-hyperframes | Port a Remotion video to HyperFrames | heygen-com/hyperframes |

Example prompt: "Using /video-shotcraft, make a 30-second vertical ad for Meridian from the live app's dashboard, leads, quotes and invoices screens, with music and sound effects."
