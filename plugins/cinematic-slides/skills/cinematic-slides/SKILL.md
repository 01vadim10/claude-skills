---
name: cinematic-slides
description: Makes cinematic talk decks, where every slide is a live full-screen 3D scene that plays on each click, published as one web page with speaker notes and presenter keys. Use this whenever someone wants a presentation, pitch, keynote, lightning talk, demo-day or business-plan deck that should feel like a film ("cinematic", "3D slides", "immersive", "wow the room", "not another PowerPoint"), whenever they hand over a plan, strategy doc or repo and ask for a cinematic presentation of it, and whenever they want a deck made this way restyled, repriced, shortened, corrected or continued. Not for .pptx files, Google Slides, or plain decks that people will edit in a slide editor.
---

# Cinematic slides

A deck in this style is a short film that the presenter steps through. Each slide is a full-window, real-time scene with one or
two lines of large type over it, and the picture makes the argument. Each click starts a **beat**: something is revealed, or the
world changes. Shader transitions link the scenes. Nothing else is on screen until the presenter asks for it.

The bundled engine does the rendering, type, navigation, building and checking. Your work is the talk: what it claims, whose
look it wears, and the worlds that show the claims.

| file | when |
|---|---|
| `scripts/deck.mjs` | `new`, `build`, `check`, `shot`, `play`, `compare`, `unpack`, `update`. Needs Node 20 or newer; everything that looks at a slide also needs Chrome or another Chromium browser |
| `references/worlds.md` | read before the plan's table: what makes a picture look like film and not like a diagram, tested recipes, pitfalls |
| `references/api.md` | read before writing the first scene |

## 1. Gather

**The talk.** Topic, audience, length, and what the room should do afterwards. If there is no topic, ask one question. Otherwise
assume what is missing and say so in the plan.

**The newest sources.** A checkout is often behind, and the document that changed everything is often last week's. In a repo, run
`git fetch` and compare with the remote's default branch before reading; read newer files with `git show origin/main:path` and leave the
person's checkout as it is. List documents by date, and include `.html`, `.pdf` and data files: plans and strategies are written as web
pages too. Where two sources disagree the newer one wins, and the person hears about it.

**What the public can already see.** The website, the app, a free tool, a demo video, a store page. Open them, or their source.
They give you three things: the look, real screens to show, and often the best opening, because a free tool people can try
tonight is a stronger first step than a price.

**The look.** The first of these that exists:
1. The brand, when the talk is for a company, product, team or event. Take fonts, colours, logo, the recurring motif and the tone of
   voice from its site or app CSS. People notice at once when a deck does not look like their own product.
2. A reference the person gave.
3. A look you choose for this subject. The starter theme (a serif over dusk orange) is only an example to replace; left in place,
   it makes every talk look the same.

## 2. Send the plan, then keep going

Send this as a message before you write scenes. It costs the person half a minute, and a wrong audience or a stale price is
cheap to fix now and expensive after the build. Then continue without waiting, unless they asked to see it first.

```
**Talk:** <title>, for <audience>, <n> minutes. They leave with: <one sentence>. We ask them to: <one action>.
**Look:** <where it comes from>: <fonts, colours, motif, real screens used>
**The room's moment:** <where they guess, fall for something, or recognise themselves before they are told>
**Most work goes into:** <the opening, one scene in the middle, the last one>

| # | Place, light, and what the room sees happen | Words on screen | Clicks | Arrives by |

**Numbers:** <value>: <what kind of number it is>, <source and date>   (one line each)
**Left out:** <what is in the sources but not in the talk, and why>
**I assumed:** <...>
```

## 3. What may go on a slide

**A number keeps its meaning.** Shortening is where meaning gets lost: "the first 40 get a discount" is a cap, "we need 40 to start"
is a goal nobody set. Every number goes into `FACTS` with what kind of number it is (price, cap, measurement, estimate, goal) and where
it comes from. The presenter sees both in the notes panel; put the source on the slide too when the number is a surprise or comes from
someone else. Then ask "why this number?" as a sceptical listener would, and put the answer in the notes.

**The room hears what is true now.** Old prices, dropped plans and the reasoning between them are the team's history. They go under
"Left out", not on a slide.

**Evidence is shown at its real size.** One interview is "one owner told us", never "owners say". What is still unknown gets one plain
sentence of its own when people are asked for money, work or a commitment. It earns trust, and someone will ask anyway.

**A talk that sells has an offer slide.** Price, what is free and for how long, what happens after that, and the one thing to do next,
in title or body size. If it is worth offering, it is not a source line.

**What listeners have to repeat tomorrow is on a slide:** the name of the thing, the price, the limit, the address. Said only in the notes, it is gone.

Quotations are real or absent. Placeholders are marked on the slide and listed in your report.

## 4. Shape the talk

- One claim per scene. About one scene per minute: 5 to 7 for a five-minute talk, 8 to 14 for ten to fifteen. `THEME.minutes` holds the
  target and `check` compares it with how long the notes take to say. Aim for 80% of the slot: pictures need silence, and rooms laugh.
- Let the room get there first. When the point is that people are wrong about something, show them the thing as they know it, let them be
  wrong, and only then turn it. When the point is a number, let them guess. A fact people walked into themselves goes home with them.
- Each scene needs a **world**: a physical thing, in a place, in a certain light, that behaves the way the claim says. Test it by hiding the
  words. If the room could still tell what happened on the click, it is a world; if it is scenery, it is decoration; if it is clean shapes on
  a plain ground, it is a diagram, and people who came for a film notice.
- Show the real product where there is one. Let it be the subject of one to three scenes, and lift out details large enough to read
  from the back row.
- Vary neighbours: wide and close, dark and bright, a place, an object, a screen, a number. Leave one slide almost still. Spend the work
  unevenly: three scenes people will describe to a friend are worth more than ten that are fine.
- The last slide says what to do next. It stays up while people talk.
- Optional devices, at most one or two, and only when they serve this talk: a deliberately dull template slide that gets torn or
  slammed away; a "you are here" recap of earlier slides; a line the presenter can drag when someone asks "what if".

**Words.** At most two lines of about eight words, sentence case, the way the presenter would say it. The claim, not the topic: "It
tells you why.", not "Explainability".

**Notes.** One per beat: what the presenter says, first person, plain and short, with stage directions in (parentheses). Decks get
forwarded, so someone will read this one alone with the notes open. Each note has to make sense without a presenter.

## 5. Build

```bash
node <skill>/scripts/deck.mjs new <dir>      # deck folder: theme.js, scenes/, img/, lib/
node <skill>/scripts/deck.mjs check <dir>    # builds <dir>/dist/index.html, then draws and audits every beat
node <skill>/scripts/deck.mjs shot <dir> id id--2 id--2@35    # full-size stills: a scene, its second beat, 35% into that beat
node <skill>/scripts/deck.mjs play <dir>     # presses through the finished page in real time: errors, load time, frames a second
```

1. Put the deck folder where it will survive the session, if the person has a place for such things; otherwise use your working folder.
2. Write `theme.js`: look first, then `FACTS`. Copy logo and screens into `img/`.
3. Write one scene per file, replacing the two examples. Use your file-writing tool: long shell heredocs are slow, and hooks can
   stall on them. Leave `lib/` alone.
4. Build the opening first and look at it with `shot` until you would put it on a poster. It sets the light and the finish for the rest,
   and changing your mind is still cheap. Then the other scenes, with `check` along the way.

Take every number from `F.name`, in words, notes and geometry alike, and compute what can be computed. When the price changes, one
line changes.

## 6. Check, every time

You cannot judge a picture from its code. First drafts always have defects, so run `check` and look, without being asked.

1. Fix every `✗`. Decide on every `!`.
2. Open every contact sheet it lists and look as someone in the last row would. The script measures; it cannot see. Ask of each picture:
   - Film still or diagram? For a diagram, go through "From clean to cinematic" in `worlds.md` again: place, light, reflection, air, lens.
   - Can I tell what this is, and does it show the claim?
   - Is the subject in frame, lit, and clear of the words on *every* beat, not just the first?
   - Next to a screenshot of the brand's own site, is this clearly the same company?
   - Would two neighbouring slides be mistaken for each other?
3. Look at the scenes that matter most at full size (`shot`); a thumbnail hides rough edges. `check --only id,id` is quicker while you are
   fixing something (it leaves `report.md` alone), `--motion` shows frames from inside a beat.
4. Repeat until there are no `✗` and nothing on the sheets bothers you. Then run `play` once: it catches what only happens live.
5. Read `check/report.md`: every number, what it means, its source, and the slides that use it. Then read the words and notes once
   straight through, as the audience.

Without a browser on the machine, `build` still works. Say plainly that nobody has looked at the result yet.

## 7. Deliver

Publish `dist/index.html` with the artifact tool as a web page (title of the talk, icon `slides`). Its guide may suggest the Slides type
for decks; this style is a page, so publish it as one. If there is no artifact tool, give the path to the file; it also
opens straight from the disk.

Report briefly:
- the link, and that it is private until they share it
- that the page needs the internet when it opens (3D library, fonts), and that the first start on a computer takes the longest, so they
  should open it once beforehand on the machine they present from
- what to check before presenting: assumed numbers, open questions, placeholders, sources that disagreed
- → or click to move, N for notes and timer, ? for the rest; on a phone tap, and swipe up for the notes
- where the deck folder is, and that changes come back to you, because a slide editor cannot open this

## 8. Change a deck

A deck people already have gets the change they asked for, and nothing else moves. For a new price or a corrected fact:

1. Keep the page from before: `cp <dir>/dist/index.html before.html`. No deck folder any more? Every built page contains its own source:
   `node <skill>/scripts/deck.mjs unpack page.html <dir>`.
2. Change the value in `FACTS`, and with it its source. Then read everything else on the slides that show it, in `scenes/` and `shared.js`: a new
   price can make "half of what they charge" false, and a line like "prices checked in March" does not cover a price from today. Look at the
   pictures in `img/` as well; a screenshot can show the old price.
3. `node <skill>/scripts/deck.mjs compare before.html <dir>` lists every number with its source, every sentence, note, transition, timing and picture that is different, says whether
   anything still carries the old number (as digits, as a word, in short form), and lays before and after side by side. Each line should be
   something you meant. Then run `check`. For new words or numbers that is all the testing it needs;
   `play` takes as long as clicking through the talk, and is for new scenes.
4. Publish to the **same** artifact, so the link people have keeps working. Start your message with what needs a decision now, the slide it is
   on and what you suggest (a discount that has become small, say). Then what changed, and where the old number still stands: their site,
   their app, their documents. People will compare. Leave those alone, and offer to update them.

None of this needs a look into the scripts or `lib/`, or a newer engine: a deck keeps the one it was built with. For a restyle or for new scenes,
`deck.mjs update <dir>` brings in the engine of this skill and keeps the old one in `lib-old/`. Light and shadows shift a little, so `compare` and look at every slide afterwards.

Decks made with version 1.0 of this skill are one hand-written `index.html` and cannot be unpacked. Edit small things in place; for a
restyle, rebuild with this version and carry the words, notes and ids over.
