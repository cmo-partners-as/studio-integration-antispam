/* ==========================================================================
   Antispam engine

   One pure function. No dependencies, no network, no state, never throws:
   it takes a form submission and returns a verdict with its reasons.

   Everything here was written against real spam that reached us, not against
   a guess at what spam looks like. The three classes we actually get:

     stuffer   every field holds the same string, and that string is our own
               URL: "New message :https://cmopartners.co/no/...:". Sent from
               sequential free addresses (aliceagito04@, aliceagito06@) with
               a nonsense phone. 30.11 and 02.12.2026.

     outreach  a plausible person with a sales pitch and a link in the body:
               "Do you take on clients outside your local area? ... We write
               the email, send it ... https://outreach4u.org/". 02.12.2026.

     filler    generated identity, generated company, a reserved 555 phone
               number, and the same filler sentence in both text areas:
               "This product, does exactly what it's suppose to do." 07.12.2026.

   A captcha would stop some of this and cost every honest visitor a puzzle.
   These signals cost the visitor nothing, because they are all things the
   submission already carries.

   Three verdicts, because deleting a real enquiry is far worse than reading
   a spam one: allow, review (delivered, marked), block (not delivered).
   ========================================================================== */

'use strict';

/* Text fields a person writes into. The engine never looks at anything else,
   so adding a field to a form cannot quietly change a verdict. */
const TEXT_FIELDS = ['name', 'company', 'product', 'project', 'situation', 'goal', 'topic', 'timing'];

/* Mail no honest company writes from twice in a row with a different number
   on the end. Used only together with other signals, never alone. */
const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'hotmail.com', 'outlook.com', 'live.com',
  'yahoo.com', 'yahoo.co.uk', 'aol.com', 'mail.ru', 'yandex.ru', 'ukr.net',
  'proton.me', 'protonmail.com', 'gmx.com', 'icloud.com',
]);

/* Phrases that only appear in cold outreach. Each one is a whole clause, so
   a client describing their own problem cannot trip them by accident. */
const OUTREACH = [
  'do you take on clients outside',
  'we help businesses find',
  'the same way i am reaching you',
  "the same way i'm reaching you",
  'increase your website traffic',
  'boost your ranking',
  'first page of google',
  'i came across your website',
  'noticed your website',
  'we can get you more leads',
  'link building',
  'guest post',
  'backlinks',
  'seo services',
  'crypto investment',
  'this product, does exactly what',
];

/* What a probe bot types to see whether the form answers before it sends
   anything real. Checked against a whole field, never inside a sentence, so
   a person writing "this is a test project" is unaffected. */
const PLACEHOLDER = new Set([
  'test', 'testing', 'тест', 'тестовый', 'тестова', 'asdf', 'asd', 'qwerty',
  'qwe', 'aaa', 'abc', 'abcd', '123', '1234', '12345', 'xxx', 'yyy', 'zzz',
  'n/a', 'na', 'none', 'no', '-', '--', '.', 'x', 'xx', 'sample', 'example',
  'test company', 'test test', 'john doe', 'ivan ivanov',
]);

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"']{4,}/i;
const HOST_RE = /\b(?:https?:\/\/)?(?:www\.)?([a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)+)/i;

function norm(v) {
  return String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');
}

function digits(v) {
  return String(v || '').replace(/\D/g, '');
}

function emailDomain(email) {
  const at = String(email || '').lastIndexOf('@');
  return at < 0 ? '' : String(email).slice(at + 1).toLowerCase();
}

/* --------------------------------------------------------------------------
   The rules. Each one reads the submission and may push a reason with its
   weight. Weights are small integers so a verdict can be explained in a line:
   nothing is a black box the way a hosted spam score is.
   -------------------------------------------------------------------------- */

function rules(sub, ctx) {
  const found = [];
  const add = (weight, code, detail) => found.push({ weight, code, detail });

  const texts = TEXT_FIELDS.map((f) => norm(sub[f])).filter(Boolean);
  const blob = texts.join(' \n ');
  const ownHosts = (ctx.ownHosts || []).map((h) => h.toLowerCase());

  /* 1. Our own address inside a field a person fills in. The stuffer bot
        scrapes the page it is posting to and pastes the URL back. Nobody
        types our domain as their own name. */
  if (ownHosts.some((h) => h && blob.includes(h))) {
    add(10, 'own_url_in_text', 'your own address inside a field a person fills in');
  }

  /* 2. The same answer in three or more fields. A person who writes the same
        sentence as their name, their company and their project is a loop. */
  const counts = new Map();
  for (const t of texts) {
    if (t.length < 4) continue;
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  const repeated = [...counts.values()].some((n) => n >= 3);
  if (repeated) add(10, 'same_text_everywhere', 'the same answer in three or more fields');

  /* 3. Name identical to company. Generators fill both from one value. */
  if (norm(sub.name) && norm(sub.name) === norm(sub.company)) {
    add(2, 'name_is_company', 'the name is identical to the company');
  }

  /* 4. A company name in the shape generators love: "Miller, Langosh and
        Baumbach". Real firms are named this way too, so it is worth little
        on its own. */
  if (/^[a-zà-ÿ]+, [a-zà-ÿ]+ and [a-zà-ÿ]+$/i.test(String(sub.company || '').trim())) {
    add(2, 'generated_company', 'a company named the way a fake-data library names one');
  }

  /* 5. Numbers that cannot ring: the 555 range is reserved for fiction, and
        a run of one repeated digit is a keyboard, not a phone. */
  const ph = digits(sub.phone);
  if (ph) {
    if (/^1?\d{3}555\d{4}$/.test(ph)) add(3, 'fake_phone_555', 'a phone number from the 555 range reserved for fiction');
    if (/(\d)\1{6,}/.test(ph)) add(3, 'fake_phone_repeat', 'seven identical digits in a row in the phone number');
    if (ph.length < 7) add(1, 'short_phone', 'the phone number is too short to ring');
  }

  /* 6. A link in the body. Clients do send their own site, so this only
        counts when the link points somewhere unrelated to their address. */
  const m = blob.match(URL_RE);
  if (m) {
    const host = (m[0].match(HOST_RE) || [])[1] || '';
    const dom = emailDomain(sub.email);
    const related = dom && host && (host.endsWith(dom) || dom.endsWith(host.replace(/^www\./, '')));
    if (related) add(1, 'own_site_link', 'a link to the sender\'s own domain');
    else add(3, 'foreign_link', `a link pointing away from the sender, to ${host}`);
  }

  /* 7. Whole clauses that exist only in cold outreach. */
  for (const phrase of OUTREACH) {
    if (blob.includes(phrase)) {
      add(4, 'outreach_phrase', `a clause that only exists in cold outreach: "${phrase}"`);
      break;
    }
  }

  /* 8. A free mailbox whose name ends in digits, next to a person whose name
        it does not resemble. aliceagito04@gmail.com against "Santos". */
  const dom = emailDomain(sub.email);
  const local = String(sub.email || '').split('@')[0].toLowerCase();
  if (FREE_MAIL.has(dom)) {
    if (/\d{2,}$/.test(local)) add(2, 'numbered_free_mail', 'a free mailbox ending in digits');
    const nameParts = norm(sub.name).split(' ').filter((p) => p.length > 2);
    const resembles = nameParts.some((p) => local.includes(p));
    if (nameParts.length && !resembles) add(1, 'email_name_mismatch', 'the address does not resemble the name');
  }

  /* 9. A probe. Before a campaign starts, a bot checks that the form answers
        at all, and types the first word that comes to hand. Nobody signs an
        enquiry "Test" and writes "Test" in the message. */
  const placeholders = ['name', 'company'].filter((f) => PLACEHOLDER.has(norm(sub[f]))).length;
  if (placeholders) add(4, 'placeholder_identity', 'the name or the company is a placeholder word');
  const bodyFields = ['product', 'project', 'situation', 'goal'];
  if (bodyFields.some((f) => PLACEHOLDER.has(norm(sub[f])))) {
    add(3, 'placeholder_body', 'the message is one placeholder word');
  }

  /* 10. Our forms post the page they stand on. A submission without it did
        not come from one of our pages, it came from a script posting to the
        endpoint directly. Worth a lot, but never alone: a visitor without
        JavaScript used to arrive this way too, which is why every form now
        carries the page in a hidden field. */
  if (!norm(sub.page)) add(4, 'no_page', 'the submission did not come from one of your pages');

  /* 11. Filled in faster than a person can read the form. Only counted when
         the page reported the time, so no-JavaScript visitors are unaffected. */
  const elapsed = Number(sub.elapsed);
  if (Number.isFinite(elapsed) && elapsed > 0 && elapsed < 2500) {
    add(4, 'too_fast', `the form was filled in in ${Math.round(elapsed / 100) / 10} seconds`);
  }

  /* 12. The same body seen before. Campaigns send one text to many sites. */
  if (ctx.seenBefore) add(3, 'repeat_submission', 'the same text has been seen before');

  return found;
}

/* --------------------------------------------------------------------------
   The verdict
   -------------------------------------------------------------------------- */

const BLOCK_AT = 6;
const REVIEW_AT = 3;

function check(submission, context) {
  let found = [];
  try {
    found = rules(submission || {}, context || {});
  } catch (err) {
    /* A broken rule must never cost us a lead: on an error the submission
       passes and the error is reported next to it. */
    return { verdict: 'allow', score: 0, reasons: [], error: String((err && err.message) || err) };
  }

  const score = found.reduce((sum, r) => sum + r.weight, 0);
  const verdict = score >= BLOCK_AT ? 'block' : score >= REVIEW_AT ? 'review' : 'allow';
  return {
    verdict,
    score,
    reasons: found.sort((a, b) => b.weight - a.weight),
  };
}

module.exports = { check, BLOCK_AT, REVIEW_AT, TEXT_FIELDS };
