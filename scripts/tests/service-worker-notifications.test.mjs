import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../../public/sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://komya.netlify.app';

function loadWorker({ clientUrl = `${ORIGIN}/` } = {}) {
  const listeners = new Map();
  const opened = [];
  const messages = [];
  const calls = { focus: 0, navigate: 0, notifications: [] };

  const client = {
    url: clientUrl,
    async navigate(url) {
      calls.navigate += 1;
      this.url = url;
      return this;
    },
    async focus() {
      calls.focus += 1;
      return this;
    },
    postMessage(message) {
      messages.push(message);
    },
  };

  const self = {
    location: new URL(ORIGIN),
    addEventListener(name, handler) {
      listeners.set(name, handler);
    },
    clients: {
      async matchAll() {
        return [client];
      },
      async openWindow(url) {
        opened.push(url);
        return null;
      },
    },
    registration: {
      async showNotification(title, options) {
        calls.notifications.push({ title, options });
      },
    },
  };

  vm.runInNewContext(source, {
    self,
    URL,
    URLSearchParams,
    Response,
    Promise,
    console,
    caches: { keys: async () => [], open: async () => ({ put: async () => {} }), match: async () => null },
    fetch: async () => new Response('', { status: 200 }),
  });

  return { listeners, client, opened, messages, calls };
}

const destinations = [
  { name: 'publication', data: { entityType: 'post', entityId: 'post-123' }, path: '/post/post-123' },
  { name: 'ressource', data: { entityType: 'resource', entityId: 'resource-123' }, path: '/resource/resource-123' },
  { name: 'conversation', data: { entityType: 'conversation', entityId: 'conversation-123' }, path: '/?conversation=conversation-123' },
  { name: 'commentaire', data: { entityType: 'comment', entityId: 'comment-123', postId: 'post-456' }, path: '/post/post-456?comment=comment-123' },
  { name: 'réseau', data: { entityType: 'network', entityId: 'network-123' }, path: '/group/network-123' },
  { name: 'groupe', data: { entityType: 'group', entityId: 'group-123' }, path: '/group/group-123' },
  { name: 'profil', data: { entityType: 'profile', entityId: 'profile-123' }, path: '/profile/profile-123' },
];

for (const destination of destinations) {
  test(`le clic sur une notification ouvre directement la destination : ${destination.name}`, async () => {
    const worker = loadWorker();
    const handler = worker.listeners.get('notificationclick');
    assert.equal(typeof handler, 'function');

    let pending;
    handler({
      notification: { data: destination.data, close() {} },
      waitUntil(promise) { pending = promise; },
    });
    await pending;

    assert.equal(worker.client.url, new URL(destination.path, ORIGIN).href);
    assert.equal(worker.calls.navigate, 1);
    assert.equal(worker.calls.focus, 1);
    assert.deepEqual(worker.opened, []);
  });
}

test('un clic alors que la destination est déjà ouverte transmet une navigation à React', async () => {
  const path = '/post/post-123';
  const worker = loadWorker({ clientUrl: new URL(path, ORIGIN).href });
  let pending;

  worker.listeners.get('notificationclick')({
    notification: { data: { entityType: 'post', entityId: 'post-123' }, close() {} },
    waitUntil(promise) { pending = promise; },
  });
  await pending;

  assert.equal(worker.calls.navigate, 0);
  assert.equal(worker.calls.focus, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(worker.messages)), [{
    type: 'KOMYA_PUSH_NAVIGATE',
    entityType: 'post',
    entityId: 'post-123',
  }]);
});

test('une notification sans destination valide ouvre l’accueil', async () => {
  const worker = loadWorker();
  let pending;

  worker.listeners.get('notificationclick')({
    notification: { data: {}, close() {} },
    waitUntil(promise) { pending = promise; },
  });
  await pending;

  assert.equal(worker.client.url, new URL('/', ORIGIN).href);
});

test('le Service Worker affiche le contenu Push et conserve les identifiants de destination', async () => {
  const worker = loadWorker();
  let pending;

  worker.listeners.get('push')({
    data: { json: () => ({
      notificationId: 'notification-123',
      title: 'KOMYA',
      body: 'Une nouvelle réponse',
      entityType: 'comment',
      entityId: 'comment-123',
      postId: 'post-456',
    }) },
    waitUntil(promise) { pending = promise; },
  });
  await pending;

  assert.equal(worker.calls.notifications.length, 1);
  const [{ title, options }] = worker.calls.notifications;
  assert.equal(title, 'KOMYA');
  assert.equal(options.body, 'Une nouvelle réponse');
  assert.equal(options.tag, 'notification-123');
  assert.deepEqual(JSON.parse(JSON.stringify(options.data)), {
    entityType: 'comment',
    entityId: 'comment-123',
    postId: 'post-456',
  });
});
