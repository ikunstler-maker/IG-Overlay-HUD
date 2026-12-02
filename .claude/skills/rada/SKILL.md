---
name: rada
description: Council of five advisors («рада») for one hard decision — five independent answers, an anonymous cross-review and a chair's verdict with one first step. Run ONLY when the owner writes «збери раду», «рада», «скликай раду», «council this» or names this skill. Never start it on your own, even for «X чи Y?» questions — then only suggest it in one line (CLAUDE.md).
---

# Рада

Five advisors answer the same question on their own, review each other's answers without names, and a chair writes the verdict. It is for decisions with 2+ real options where a mistake is costly or hard to undo. It is not for facts, code fixes, or «напиши …» tasks: say so in one line and answer normally.

The owner's word «збери раду» is the owner asking for subagents (CLAUDE.md «No subagents unless the owner asks»). It covers this one council only.

## 1. Frame the question (you, the main chat)

- Gather the facts the decision needs from the conversation and the repository: `docs/SPEC.md`, the area's `docs/backlog/<area>.md`, recent `docs/decisions/`. Read only what this question needs.
- If one fact is missing and changes the answer (budget, deadline, who uses it), ask ONE question with `AskUserQuestion`, then go on. Never more than one.
- Write the **brief**, in English, ≤400 words: the decision, the options, constraints (stack, portability, security rules, money, the owner is a non-developer), what is known, what is unknown. Write it neutrally: no hint of the option you or the owner prefer.
- **Nothing private in the brief**: no passwords, keys, tokens, env values, emails, names of team members or customers, internal host names beyond the public domain. If an advisor runs on another provider's model, its brief leaves this environment. Describe things («the backup key», «a customer») instead of quoting them.

## 2. Five advisors, in parallel

Start the four Claude advisors as `Agent` calls (`subagent_type: "general-purpose"`, `run_in_background: false`) **in one message**, so they run at once and cannot see each other. Run the Newcomer at the same time (as a fifth `Agent`, or on another model — below). Each gets the brief and its role; each answers in 150–300 words, **in Ukrainian** (the answers go into the owner's report as they are), ending with «Підсумок: …» in one sentence, and states its stance on the leading option: «за», «частково» or «проти». Advisors only think: tell them not to edit files, run builds or touch GitHub.

| Role | Lens |
|---|---|
| **Skeptic** | Where does it break? Hidden costs, risks to data, security, law, money; the question the owner is avoiding. |
| **First principles** | Are we solving the right problem? Rebuild it from the goal; maybe the real answer is a third option. |
| **Visionary** | Where is the bigger win than planned? What does this make possible in a year? |
| **Newcomer** | Knows nothing about us or the field. What is unclear, odd or assumed without saying? What would a new user or customer not get? |
| **Practitioner** | What exactly happens on Monday morning? Smallest version, effort, order, what can be undone. |

**Optional: Newcomer on another model** — so the council is not one model talking to itself. Put a small script next to this file (e.g. `other-model.mjs`) that reads the prompt from stdin, calls the other provider's API (key only via the environment / proxy, model name from an env variable, never in Git), strips key-, token- and email-shaped text, prints the answer and exits with 2 when unavailable. Exit 2 → run the Newcomer as a fifth Claude `Agent` and remember the reason for the verdict. Without such a script all five run as Claude `Agent`s.

## 3. Anonymous cross-review

- Shuffle the five answers and label them **A–E** without role names (keep the key to yourself).
- Give every advisor (same role and engine as before, all in one message) all five answers and ask, in ≤200 words, in Ukrainian: which answer is strongest and why; the biggest blind spot in each; what **all** of them missed.
- If the other model failed in step 2, it is not retried here.

## 4. The chair (you, the main chat)

You see the answers with names and all reviews. Weigh arguments, not votes: one advisor may beat four if the reasons are stronger. Never «it depends». Everything the owner reads is Ukrainian, formal «ви», plain words, no English role names. The plan table of CLAUDE.md is **not** used for a council.

### 4a. The record — `docs/councils/<yyyy-mm-dd-hhmm>-<code-lower>-<slug>.md`

The single source of truth: the page, the Drive copy and later chats read it. Time is Kyiv time; `slug` is 2–4 Latin words. Shape:

- Front matter, one line per key: `title` — «<Сервіс> <КОД> - <суть питання>» (area or service name, or Platform; the step code's letters, no digits; the gist in a few Ukrainian words); `when` — `2026.11.28-2120`; `question`; `engines` — which advisor ran on which model, or «усі радники — Claude»; `cost` — roughly; `page` — the claude.ai page link (after 4b); `decision: pending`; `decision_note:`; `decision_date:`.
- `# <title> (<when>)`, then these `##` sections in this order, each heading with its emoji: `⚖️ Вердикт` (one option, why) · `🎯 Перший крок` (ONE action, who, how long) · `🗳 Голоси` (one line per advisor: `- 🛡 Скептик · за · <позиція одним реченням>`; marks 🛡 Скептик, 🧱 Мислитель першооснов, 🔭 Візіонер, 🐣 Новачок, 🔧 Практик; stance `за` / `частково` / `проти`) · `🤝 Де рада згодна` · `⚔️ Де рада сперечається` (who argues what, by role) · `🕳 Сліпі зони` (what came out only in the reviews) · `🔁 Що змінить вердикт` · `📝 Відповіді радників` (`### <mark> <role>` + the full answer) · `🔍 Рецензії` (`### <mark> <role>` + that advisor's review) · `✅ Рішення власниці` («⏳ Ще не вирішено»).
- No secrets, keys or personal data — the file goes to GitHub and the owner's Drive.

### 4b. The page (claude.ai)

Build one self-contained HTML page from the record (verdict, first step, an за/частково/проти scale, the five advisors with full answers and reviews folded, the owner's decision; inline CSS, light + dark, no external files; a `render.mjs` here keeps every page the same). Publish that file with the Artifact tool: `icon: "scale"`, `description` = the question in one sentence, no `capabilities` (the page only shows; the owner decides in chat). Put the link into `page:` of the record.

### 4c. The card (the chat reply)

Short, readable on a phone; **every vote on its own line** (a blank line between lines, so long votes never run together):

```
**🏛 Рада · <title>** (<code n/N if from a step>)

**⚖️ Вердикт:** <one option in one sentence>

**🎯 Перший крок:** <👤/🤖/🤝 who> · <time> — <one action>

**🗳 Голоси**

🛡 Скептик — ✅ за — <one sentence>

🧱 Мислитель першооснов — ⚠️ частково — <one sentence>

🔭 Візіонер — ❌ проти — <one sentence>

🐣 Новачок (<model>) — ✅ за — <one sentence>

🔧 Практик — ✅ за — <one sentence>

**🤝 Згодні:** <one line>

**⚔️ Сперечаються:** <one line>

**🕳 Сліпі зони:** <one line>

**🔁 Що змінить вердикт:** <one line>

**💸** <cost> · **📄 Повний звіт:** <page link>
```

### 4d. The archive (GitHub → Google Drive)

- The record goes to GitHub as a document change: into this chat's own open PR when it has one; otherwise a draft PR `[RADA] <title>` with only `docs/councils/` files (not a road-map stage; only documents change, so its checks are short), marked ready and labelled `queue` like any PR. The page HTML is never committed: the site builds it from the record.
- Optional: a daily sync copies the records' pages to the owner's cloud folder «Ради».

### 4e. The owner's decision

The owner tells the chat (no buttons on the page: one source of truth). Write it into the record — `decision` (`accepted` / `thinking` / `reconvene`), `decision_note`, `decision_date`, and the `✅ Рішення власниці` section — in this chat's PR or a `[RADA]` PR, and republish the page from the record (same `url`). 

Then stop. The verdict is advice: a feature or a step still goes through the normal workflow (plan → the owner's OK → code). Do not start the first step on your own.
