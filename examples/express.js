/* Drop-in for an Express app. The same three lines work in any framework:
   build the submission, ask the engine, decide. */
'use strict';

const express = require('express');
const { check } = require('../lib/engine.js');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

const OWN_HOSTS = ['example.com'];

app.post('/contact', (req, res) => {
  const submission = {
    name: req.body.name,
    company: req.body.company,
    email: req.body.email,
    phone: req.body.phone,
    project: req.body.message,
    page: req.body.page,        // a hidden field on the form
    elapsed: req.body.elapsed,  // milliseconds the form was open
  };

  const judged = check(submission, { ownHosts: OWN_HOSTS });

  if (judged.verdict === 'block') {
    /* Answer a bot exactly as you answer a person. Telling a script that it
       failed only teaches it to come back in another shape. */
    console.log('blocked %d: %s', judged.score, judged.reasons.map((r) => r.code).join(' '));
    return res.json({ ok: true });
  }

  if (judged.verdict === 'review') {
    submission.warning = judged.reasons.map((r) => r.detail).join('; ');
  }

  // deliver(submission)
  res.json({ ok: true });
});

module.exports = app;
