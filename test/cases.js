/* Cases for the engine.
 *
 * Every spam case copies the SHAPE of a submission that really reached us,
 * with the addresses and names replaced: real senders, even bots, do not go
 * into a repository. The dates say when that shape was seen.
 *
 * The honest cases matter more than the spam ones. A filter that blocks
 * every bot and one client a year is worse than no filter. */

module.exports = [
  /* ---------- must pass ---------- */
  {
    name: 'honest: Norwegian club, no-JS, short answer',
    expect: 'allow',
    sub: {
      name: 'Hanne Lie', company: 'Oslo Turnforening', email: 'hanne@osloturn.no',
      phone: '+47 900 11 222', page: '/no/medlemssystem', lang: 'nb',
      project: 'Vi har 600 medlemmer i et regneark og trenger noe bedre.',
    },
  },
  {
    name: 'honest: Ukrainian agency, links to own site',
    expect: 'allow',
    sub: {
      name: 'Олена Кравець', company: 'ТОВ Промінь', email: 'o.kravets@promin.ua',
      phone: '+380 50 123 45 67', page: '/ua/kontakty', lang: 'uk',
      project: 'Наш сайт promin.ua, треба зробити кабінет для клієнтів.',
    },
  },
  {
    name: 'honest: founder on gmail, name matches address',
    expect: 'allow',
    sub: {
      name: 'Peter Berg', company: 'Berg Consulting', email: 'peterberg@gmail.com',
      phone: '+47 411 22 333', page: '/contact', lang: 'en',
      project: 'I need a landing page and a booking form for a small practice.',
    },
  },
  {
    name: 'honest: consultation booking with a long answer',
    expect: 'allow',
    sub: {
      name: 'Marta Nowak', company: 'Nowak Design', email: 'marta@nowakdesign.pl',
      page: '/people/mykola-hunchak', lang: 'en', topic: 'AI in your company',
      situation: 'We are eight people and most of the week goes on quoting.',
      goal: 'I want to know which part to automate first.',
      elapsed: 95000,
    },
  },

  /* ---------- must be blocked ---------- */
  {
    name: 'spam: stuffer, our own URL in every field (30.11.2026)',
    expect: 'block',
    sub: {
      name: 'New message :https://cmopartners.co/no/stotte-til-utviklingsprosjekt:',
      company: 'New message :https://cmopartners.co/no/stotte-til-utviklingsprosjekt:',
      email: 'exampleuser04@gmail.com', phone: '+18933552521',
      product: 'New message :https://cmopartners.co/no/stotte-til-utviklingsprosjekt:',
      project: 'New message :https://cmopartners.co/no/stotte-til-utviklingsprosjekt:',
      page: '', lang: 'nb',
    },
  },
  {
    name: 'spam: cold outreach with a pitch and a link (02.12.2026)',
    expect: 'block',
    sub: {
      name: 'Santos Example', company: 'Santos Example',
      email: 'santos.example@gmail.com', phone: '639231974', page: '', lang: 'nb',
      product: 'Hi, Do you take on clients outside your local area? '
        + 'We help businesses find them by email, the same way I am reaching you now. '
        + 'You can find out more here: https://outreach4u.org/',
    },
  },
  {
    name: 'spam: generated identity, 555 phone, filler text (07.12.2026)',
    expect: 'block',
    sub: {
      name: 'Abigail Example', company: 'Miller, Langosh and Baumbach',
      email: 'snyderchambersh488@hotmail.com', phone: '+1 (367) 555-7357',
      page: '', lang: 'nb', topic: 'AI in your company',
      situation: 'This product, does exactly what it is suppose to do.',
      goal: 'This product, does exactly what it is suppose to do.',
    },
  },
  {
    name: 'spam: script posting straight to the endpoint, filled instantly',
    expect: 'block',
    sub: {
      name: 'qwerty', company: 'qwerty', email: 'zz9910@mail.ru',
      phone: '1111111111', page: '', elapsed: 300,
      project: 'seo services and backlinks for your site',
    },
  },

  {
    name: 'spam: probe checking the form answers (28.12.2026)',
    expect: 'block',
    sub: {
      name: 'Test', company: 'Test Company', email: 'nickieexampleab@aol.com',
      phone: '+79990000000', page: '', lang: 'nb', product: 'Test',
    },
  },

  /* ---------- the grey zone: delivered, but marked ---------- */
  {
    name: 'grey: no page and a free mailbox, otherwise plausible',
    expect: 'review',
    sub: {
      name: 'Jon Dahl', company: 'Dahl AS', email: 'jon.dahl@gmail.com',
      phone: '+47 988 77 666', page: '', lang: 'nb',
      project: 'Hei, kan dere lage en enkel nettbutikk?',
    },
  },
];
