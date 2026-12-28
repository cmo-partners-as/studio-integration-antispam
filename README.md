# Antispam for forms

A spam filter that reads only what the visitor already typed, gives a score
with the reasons behind it, and asks the visitor for nothing. No captcha, no
checkbox, no third-party script, no dependencies. One file of Node.

Running on cmopartners.co since December 2026.

```js
const { check } = require('./lib/engine.js');

const judged = check(submission, { ownHosts: ['example.com'] });
// { verdict: 'block', score: 13, reasons: [ { weight: 4, code: 'outreach_phrase', detail: '…' }, … ] }
```

---

## Why not a captcha

A captcha is not a spam filter. It makes each request more expensive, which
is a different thing. Proof-of-work widgets are solved by any bot willing to
spend the cycles, and the hosted ones move the decision, and the visitor's
data, to somebody else. Meanwhile every honest visitor pays with a puzzle.

A hosted scoring API works, but it sends the text of every enquiry to a
third party, returns a number without saying why, and becomes a dependency
in each site you build.

The signals used here cost the visitor nothing, because they are all things
the submission already carries.

---

## What it catches

Four shapes, taken from submissions that actually arrived, not from a guess
at what spam looks like.

**The stuffer.** Every field holds the same string, and that string is the
URL of the page it is posting to: the bot scraped your site and pasted your
own address back at you. Sent from sequential free addresses.

**Cold outreach.** A plausible person, a readable message, a sales pitch and
a link to somewhere else. The hardest of the four, because everything about
it looks human except the purpose.

**The generated identity.** A name and a company from a fake-data library, a
phone number from the 555 range reserved for fiction, and the same filler
sentence in every text area.

**The probe.** `Test` in the name, `Test Company` in the company, `Test` in
the message. This is a bot checking that your form answers at all, before a
campaign starts. Catching the probe is how you miss the campaign.

---

## The rules

Twelve signals, small weights, the sum decides. Each one that fires explains
itself in a sentence, so a verdict is never a number you have to trust.

| Weight | Signal | Why it holds |
|---:|---|---|
| 10 | Your own domain inside a field a person fills in | Nobody types your address as their own name |
| 10 | The same answer in three or more fields | A person does not answer three different questions with one sentence |
| 4 | The submission did not come from one of your pages | Your forms post the page they stand on in a hidden field. Empty means a script posted straight to the endpoint |
| 4 | Filled in faster than 2.5 seconds | The form reports how long it was open. No number, no penalty, so a visitor without JavaScript loses nothing |
| 4 | A whole clause that only exists in cold outreach | Sixteen complete clauses, never single words |
| 4 | The name or the company is a placeholder | `test`, `asdf`, `qwerty`, `123`. Matched against the whole field, so "this is a test project" in a message is untouched |
| 3 | A link pointing away from the sender's own domain | A link to their own site is worth 1 |
| 3 | A phone from the 555 range, or seven identical digits in a row | 555 is reserved for fiction, `+79990000000` is a keyboard |
| 3 | The same text has been seen before | Campaigns send one message to many sites |
| 3 | The message is one placeholder word | As above, for the text areas |
| 2 | The name is identical to the company | Generators fill both from one value |
| 2 | A company named like `Miller, Langosh and Baumbach` | A fake-data library pattern. Real firms are named this way too, hence the small weight |
| 2 | A free mailbox ending in digits | `…04@`, `…06@`, one after another |
| 1 | The address does not resemble the name | Means nothing alone, works in the sum |

### Three verdicts, not a switch

| Score | Verdict | What to do with it |
|---|---|---|
| 0-2 | `allow` | An ordinary submission |
| 3-5 | `review` | **Deliver it**, with the reasons attached. A person decides |
| 6+ | `block` | Do not deliver. Log the reasons, not the message |

Losing one real enquiry costs more than reading ten spam ones, which is why
the middle exists. A submission that merely looks unusual does not vanish.

**Answer a blocked bot exactly as you answer a person**: the same 200, the
same thank-you page. Telling a script that it failed only teaches it to come
back in a shape you have not seen.

### What it will not do

It never calls out, keeps no state and does not throw. A rule that fails
lets the submission through and reports the failure next to it. It reads
only the fields you hand it, so adding a field to a form cannot quietly
change a verdict.

---

## Two ways to use it

### As a file, inside your own Node app

Copy `lib/engine.js` in and call it. No install, no dependency, nothing to
keep up to date. See `examples/express.js`.

Two changes on the form side make the strongest signals honest:

```html
<!-- the page this form stands on, so a visitor without JavaScript
     is not mistaken for a script posting to the endpoint -->
<input type="hidden" name="page" value="/contact">
```

```js
// how long the form was open, so an instant submission stands out
const openedAt = Date.now();
payload.elapsed = Date.now() - openedAt;
```

### As a service, from any language

Deploy this repository and call it over HTTP. Useful when the app is not
Node, or when the form sits on a platform you do not control.

```
POST /check
X-Api-Key: <one of ANTISPAM_KEYS>

{ "submission": { ...the form fields... } }

-> { "ok": true, "verdict": "block", "score": 13, "reasons": [ … ] }
```

**Nothing is stored.** The service keeps a counter per key and no submission
text ever reaches disk. That is the point: a filter in front of somebody
else's form must not become a copy of their enquiries.

`GET /` serves a page where you can paste a submission and watch the reasons
appear, which is the fastest way to decide whether to trust it.

---

## Settings

| Variable | What it is |
|---|---|
| `ANTISPAM_KEYS` | Who may call the service: `key:owner` pairs, comma separated. Invent the keys yourself. Without this the service answers 401 to everyone |
| `OWN_HOSTS` | Your own domains, comma separated. The filter has to know your address to notice a bot pasting it back |
| `PORT` | Defaults to 8080 |

---

## Tests

```bash
npm test
```

Ten cases: four honest submissions, five spam, one in the grey zone. The
honest ones matter more. A filter that stops every bot and one client a year
is worse than no filter, so the exit code is non-zero if any verdict moves.

No case contains a real address: the shapes are reproduced, the identities
are not.

---

Built by [CMO Partners](https://cmopartners.co) for
[CMO Studio](https://studio.cmopartners.co). MIT.
