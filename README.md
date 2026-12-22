# Claude skills

A small marketplace of [Claude](https://claude.ai) skills.

| Skill | What it does |
|---|---|
| [cinematic-slides](plugins/cinematic-slides/skills/cinematic-slides/SKILL.md) | Builds cinematic talk decks where every slide is a live WebGL scene with timed beats, shader transitions (wipe, portal, tear, wash, split-flap…), speaker notes and presenter keys, delivered as one HTML page (it loads the 3D library and fonts from the web when it opens). Takes the look from your own site or app, keeps every number with its source, and checks every slide in a real browser before you see it. Change a price later, and it shows you before and after for everything that moved. |

## Install

**Claude Code**

```
/plugin marketplace add 01vadim10/claude-skills
/plugin install cinematic-slides@vadzim-skills
```

**Claude app (claude.ai / desktop)**

Download the skill folder [`plugins/cinematic-slides/skills/cinematic-slides`](plugins/cinematic-slides/skills/cinematic-slides), zip it (the zip should contain the `cinematic-slides` folder with `SKILL.md` inside), then upload it from the skills section of your settings.

**Anywhere else**

Copy the whole [`cinematic-slides`](plugins/cinematic-slides/skills/cinematic-slides) folder into your agent's skills directory, e.g. `~/.claude/skills/cinematic-slides/`. `SKILL.md` alone is not enough: the engine, the build script and the references sit next to it.

**Needs** Node 20 or newer. Checking a deck also needs Chrome or another Chromium browser; without one the deck still builds, unchecked.

## Use

Ask for it by style: *"Make a cinematic talk about X, every slide a live 3D scene."*
Give it your plan, repo or notes to work from: *"Make a cinematic presentation of our business plan. Everything is in this repo."*
Later: *"The price is $29 now, update the deck."*

Presenter keys in the finished deck: → / click next · ← back · N notes and timer · G overview · P play by itself · F fullscreen · M sound · ? help.

## License

MIT
