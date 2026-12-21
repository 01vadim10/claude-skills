# Claude skills

A small marketplace of [Claude](https://claude.ai) skills.

| Skill | What it does |
|---|---|
| [cinematic-slides](plugins/cinematic-slides/skills/cinematic-slides/SKILL.md) | Builds cinematic talk decks where every slide is a live WebGL scene with timed beats, shader transitions (tear, fold, wash, split-flap…), speaker notes and presenter keys, delivered as one self-contained HTML page. |

## Install

**Claude Code**

```
/plugin marketplace add 01vadim10/claude-skills
/plugin install cinematic-slides@vadzim-skills
```

**Claude app (claude.ai / desktop)**

Download the skill folder [`plugins/cinematic-slides/skills/cinematic-slides`](plugins/cinematic-slides/skills/cinematic-slides), zip it (the zip should contain the `cinematic-slides` folder with `SKILL.md` inside), then upload it from the skills section of your settings.

**Anywhere else**

Copy `SKILL.md` into your agent's skills directory, e.g. `~/.claude/skills/cinematic-slides/SKILL.md`.

## Use

Ask for it by style: *"Make a cinematic talk about X, every slide a live 3D scene."*
Presenter keys in the finished deck: → / click next · ← back · N notes · G overview · F fullscreen · ? help.

## License

MIT
