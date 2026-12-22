import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

async function loadModule(file, dependencies, globals = {}) {
  const source = await readFile(new URL(`../app/${file}`, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const loadedModule = { exports: {} };
  vm.runInNewContext(code, {
    module: loadedModule, exports: loadedModule.exports,
    require(name) {
      assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
      return dependencies[name];
    },
    process: { env: { LEAD_WEBHOOK_URL: 'https://example.invalid/hook' } },
    URL, ...globals,
  }, { filename: file });
  return loadedModule.exports;
}

async function notifier({ failFirstQuery = false, failDelivery = false } = {}) {
  const queries = [], sent = [], failed = [];
  let active = 0, maximumActive = 0;
  const api = await loadModule('lib/lead-notifications.ts', {
    '@runtime/database': {
      databaseConfigured: () => true,
      async pendingDeliveries(channels, limit, leadId) {
        queries.push({ channels: Array.from(channels), limit, leadId });
        if (failFirstQuery && queries.length === 1) throw new Error('Database unavailable');
        return [{ id: leadId ?? 'old-failed-delivery', channel: 'webhook', attempts: 0 }];
      },
      markDeliverySent: async id => sent.push(id),
      markDeliveryFailed: async id => failed.push(id),
      queueDelivery: async () => {},
    },
    './notification-channels': { configuredDeliveryChannels: () => ['webhook'] },
    './smtp-email': {},
  }, {
    async fetch() {
      active++; maximumActive = Math.max(maximumActive, active);
      await Promise.resolve(); active--;
      return { ok: !failDelivery, status: failDelivery ? 503 : 200 };
    },
  });
  return { ...api, queries, sent, failed, maximumActive: () => maximumActive };
}

test('new lead deliveries are scoped and do not request old failed deliveries', async () => {
  const n = await notifier();
  await n.flushPendingNotifications('new-lead');
  assert.deepEqual(n.queries, [{ channels: ['webhook'], limit: 20, leadId: 'new-lead' }]);
  assert.deepEqual(n.sent, ['new-lead']);
});

test('an explicit general retry keeps the unscoped queue available', async () => {
  const n = await notifier(); await n.flushPendingNotifications();
  assert.equal(n.queries[0].leadId, undefined);
  assert.deepEqual(n.sent, ['old-failed-delivery']);
});

test('simultaneous new leads are serialized without losing either delivery', async () => {
  const n = await notifier();
  await Promise.all([n.flushPendingNotifications('first'), n.flushPendingNotifications('second')]);
  assert.deepEqual(n.sent, ['first', 'second']);
  assert.equal(n.maximumActive(), 1);
});

test('a failed queue query does not poison subsequent new lead deliveries', async () => {
  const n = await notifier({ failFirstQuery: true });
  const results = await Promise.allSettled([n.flushPendingNotifications('first'), n.flushPendingNotifications('second')]);
  assert.equal(results[0].status, 'rejected'); assert.equal(results[1].status, 'fulfilled');
  assert.deepEqual(n.sent, ['second']);
});

test('unsuccessful delivery stays failed for a later explicit retry', async () => {
  const n = await notifier({ failDelivery: true });
  await n.flushPendingNotifications('new-lead');
  assert.deepEqual(n.sent, []); assert.deepEqual(n.failed, ['new-lead']);
});

test('database selection binds a UUID scope and keeps general retry filters', async () => {
  const calls = [];
  const database = await loadModule('lib/database-postgres.ts', {
    postgres: () => (strings, ...values) => { calls.push({ sql: strings.join('?'), values }); return []; },
    './lead-economics': {}, './booking-slots': {},
  }, { process: { env: { DATABASE_URL: 'postgres://example.invalid/test' } } });
  const id = '00000000-0000-4000-8000-000000000001';
  await database.pendingDeliveries(['webhook'], 20, id);
  await database.pendingDeliveries(['webhook'], 20);
  assert.match(calls[0].sql, /AND \(\?::uuid IS NULL OR o\.lead_id = \?::uuid\)/);
  assert.deepEqual(calls[0].values.slice(0, 2), [id, id]);
  assert.deepEqual(calls[1].values.slice(0, 2), [null, null]);
  for (const { sql } of calls) {
    assert.match(sql, /status IN \('pending', 'failed'\)/);
    assert.match(sql, /next_attempt_at <= now\(\)/);
    assert.match(sql, /attempts < CASE/);
  }
});

test('public lead handler scopes its after callback while admin retains general retry', async () => {
  const route = await readFile(new URL('../app/api/lead/route.ts', import.meta.url), 'utf8');
  const admin = await readFile(new URL('../app/api/admin/leads/route.ts', import.meta.url), 'utf8');
  assert.match(route, /await flushPendingNotifications\(lead\.id\)/);
  assert.doesNotMatch(route, /await flushPendingNotifications\(\)/);
  assert.match(admin, /await flushPendingNotifications\(\)/);
});

test('a real local POST schedules delivery only for its newly saved lead', async () => {
  const callbacks = [], queued = [], flushed = [];
  const id = '00000000-0000-4000-8000-000000000002';
  const route = await loadModule('api/lead/route.ts', {
    '../../lib/lead-contact': await loadModule('lib/lead-contact.ts', {}),
    'next/server': { after: callback => callbacks.push(callback) },
    '../../lib/admin-auth': { requestClientKey: async () => 'synthetic-client' },
    '../../lib/notification-channels': { configuredDeliveryChannels: () => ['webhook'] },
    '@runtime/database': {
      BookingSlotUnavailableError: class extends Error {},
      databaseConfigured: () => true,
      consumeDatabaseRateLimit: async () => true,
      createLead: async () => ({ id, public_number: 1 }),
    },
    '../../lib/lead-notifications': {
      enqueueLeadNotifications: async value => queued.push(value),
      flushPendingNotifications: async value => flushed.push(value),
    },
  }, { Request, Response });
  const response = await route.POST(new Request('https://example.invalid/api/lead', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Synthetic test', contact: '+7 (999) 000-00-00', alternative: 'test@example.invalid', consent: 'yes' }),
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, number: 1 });
  assert.deepEqual(queued, [id]); assert.equal(callbacks.length, 1);
  await callbacks[0](); assert.deepEqual(flushed, [id]);
});

test('all forms reject malformed contacts before storage and preserve valid preferences', async () => {
  const saved = [];
  const save = async input => {
    saved.push(input);
    return { id: 'synthetic', public_number: 1 };
  };
  const route = await loadModule('api/lead/route.ts', {
    '../../lib/lead-contact': await loadModule('lib/lead-contact.ts', {}),
    'next/server': { after() {} },
    '../../lib/admin-auth': { requestClientKey: async () => 'synthetic-client' },
    '../../lib/notification-channels': {},
    '@runtime/database': {
      databaseConfigured: () => true, consumeDatabaseRateLimit: async () => true,
      createLead: save, createBookingLead: save,
    },
    '../../lib/lead-notifications': { enqueueLeadNotifications: async () => {} },
  }, { Request, Response });
  for (const service of ['Заявка', 'Запись на консультацию']) {
    const send = async fields => route.POST(new Request('https://example.invalid/api/lead', {
      method: 'POST', body: JSON.stringify({
        name: 'Тест', contact: '8 (999) 000-00-00', consent: 'yes', service,
        bookingDate: '2027-01-15', bookingTime: '11:00', bookingMethod: 'Онлайн',
        utmSource: 'example.invalid', ...fields,
      }),
    }));
    const before = saved.length;
    for (const contact of [null, '', 'Телефон4', 'test@example.invalid', 89990000000,
      '+7999000000', '+799900000000', '+7(9990000000', '+79990000000x', '++79990000000']) {
      assert.equal((await send({ contact })).status, 422);
    }
    for (const fields of [{ name: ' ' }, { name: [] }, { consent: 'no' }, { preference: 'other' },
      { preference: 'unknown' }, { alternative: 'x\ny' }]) {
      assert.equal((await send(fields)).status, 422);
    }
    assert.equal(saved.length, before);
    assert.equal((await send({ preference: 'sms' })).status, 200);
    assert.match(saved.at(-1).contact, /^\+79990000000 · Предпочтительно: SMS$/);
    for (const [preference, label] of [[undefined, 'Не важно'], ['any', 'Не важно'], ['call', 'По телефону'], ['email', 'Email'], ['messenger', 'Мессенджеры']]) {
      assert.equal((await send({ preference })).status, 200);
      assert.equal(saved.at(-1).contact, '+79990000000 · Предпочтительно: ' + label);
    }
    assert.equal((await send({ contact: '+7 999 000 00 00', preference: 'email',
      alternative: 'test@example.invalid', message: 'Тест', publication: 'yes' })).status, 200);
    assert.match(saved.at(-1).contact, /test@example.invalid · Предпочтительно: Email/);
    assert.doesNotMatch(saved.at(-1).message, /публикаци/i);
    assert.equal(saved.at(-1).utm_source, 'example.invalid');
    if (service === 'Заявка') {
      assert.equal(saved.at(-1).message, 'Тест');
      const qa = { service: 'Вопрос для разбора', publication: 'qa-v1', message: 'Что подготовить?' };
      const count = saved.length;
      for (const fields of [{ consent: 'no' }, { publication: undefined }, { publication: 'yes' },
        { message: ' ' }, { message: 'x'.repeat(2001) }, { message: null }, { message: 'x\0' }, { contact: '' }]) {
        assert.equal((await send({ ...qa, ...fields })).status, 422);
      }
      assert.equal(saved.length, count);
      assert.equal((await send(qa)).status, 200);
      assert.equal(saved.at(-1).source, 'question');
      assert.match(saved.at(-1).message, /qa-v1\]\nЧто подготовить\?$/);
    }
    if (service === 'Запись на консультацию') {
      assert.match(saved.at(-1).message, /Вопрос к консультации: Тест$/);
      const count = saved.length;
      for (const message of [[], 42, "a".repeat(2001), "x\0y"]) {
        assert.equal((await send({ message })).status, 422);
      }
      for (const bookingProposal of ['', ' ', null, undefined, 'x'.repeat(121), 'a\nb']) {
        assert.equal((await send({ bookingMethod: 'custom', bookingProposal })).status, 422);
      }
      assert.equal(saved.length, count);
      assert.equal((await send({ bookingMethod: 'custom', bookingProposal: '  Видеозвонок в MAX  ', message: '  Обсудить договор  ' })).status, 200);
      assert.match(saved.at(-1).message, /Предложение клиента — Видеозвонок в MAX\nВопрос к консультации: Обсудить договор$/);
      assert.equal((await send({ bookingMethod: 'Онлайн', bookingProposal: 'Не передавать' })).status, 200);
      assert.doesNotMatch(saved.at(-1).message, /Не передавать|Вопрос к консультации/);
    }
  }
});

test('answer editor permits only reviewed publications and keeps source fields private', async () => {
  const answers = await loadModule('lib/answers.ts', {});
  const changes = [];
  let authorized = false;
  const route = await loadModule('api/admin/answers/route.ts', {
    '../../../lib/admin-auth': { isAdmin: () => authorized, sameOrigin: req => req.headers.get('origin') === 'https://example.invalid' },
    '../../../lib/content': { services: [{ slug: 'nasledstvo' }] },
    '../../../lib/lead-contact': await loadModule('lib/lead-contact.ts', {}),
    '../../../lib/answers': answers,
    '@runtime/database': { databaseConfigured: () => true, changeAnswer: input => { changes.push(input); return 'ok'; } },
  }, { Request, Response, URL, crypto });
  const url = 'https://example.invalid/api/admin/answers';
  const content = { ...answers.emptyAnswer, title: 'Вопрос', category: 'Пример', answer: 'Ответ', contact: 'test@example.invalid' };
  const submit = (values, origin = 'https://example.invalid') => route.POST(new Request(url, {
    method: 'POST', headers: { origin }, body: JSON.stringify({ action: 'publish', reviewed: true, source: null,
      revision: 0, id: null, content, ...values }),
  }));
  assert.equal((await route.GET(new Request(url))).status, 401);
  assert.equal((await submit({})).status, 401);
  authorized = true;
  assert.equal((await submit({}, 'https://other.invalid')).status, 403);
  for (const invalid of [{ reviewed: false }, { source: 'bad' }, { revision: 1 }, { action: 'erase' }]) {
    assert.equal((await submit(invalid)).status, 422);
  }
  for (const invalid of [{ title: ' ' }, { answer: '' }, { category: '' }, { answer: 'test@example.invalid' },
    { question: '+7 (999) 000-00-00' }, { tips: 'a'.repeat(3001) }, { service: 'bad' }, { position: -1 }]) {
    assert.equal((await submit({ content: { ...content, ...invalid } })).status, 422);
  }
  assert.equal(changes.length, 0);
  assert.equal((await submit({})).status, 200);
  assert.equal(changes[0].content.contact, undefined);
  assert.equal((await submit({ action: 'draft', reviewed: false, content: { ...content, answer: '' } })).status, 200);
});
