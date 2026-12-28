// Runs the relay's own code against an in-memory database and a clock that can be moved,
// to check what it remembers and what it forgets. Needs Node.js 22.13 or later.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const source = readFileSync(new URL('../relay/worker.mjs', import.meta.url), 'utf8').replace(/^import .*\n/, `
  class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }
  class WebSocketRequestResponsePair {}
  class Response { constructor(body, init) { Object.assign(this, init); } }
  const WebSocketPair = globalThis.TestSocketPair;
`);
const HOUR = 3600000;
const DAY = 24 * HOUR;
let now = Date.UTC(2026, 11, 24, 18);
Date.now = () => now;

let current;
globalThis.TestSocketPair = class {
  constructor() {
    const heard = [];
    const server = {
      readyState: 1, heard, send: text => heard.push(JSON.parse(text)),
      serializeAttachment(value) { this.kept = structuredClone(value); }, deserializeAttachment() { return structuredClone(this.kept); },
      close() { this.readyState = 3; },
    };
    this[0] = server;
    this[1] = server;
  }
};
globalThis.WebSocket.OPEN ??= 1;
const { Sit } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

function createSit() {
  let database = new DatabaseSync(':memory:');
  const sockets = [];
  let alarm = null;
  const storage = {
    sql: {
      exec(query, ...values) {
        const statement = database.prepare(query);
        const reads = query.startsWith('SELECT');
        const rows = reads ? statement.all(...values) : [];
        const rowsWritten = reads ? 0 : Number(statement.run(...values).changes);
        return { rowsWritten, toArray: () => rows, one: () => rows[0] };
      },
    },
    async setAlarm(at) { alarm = at; },
    async deleteAll() { database = new DatabaseSync(':memory:'); alarm = null; },
  };
  const ctx = { storage, setWebSocketAutoResponse() {}, acceptWebSocket: socket => sockets.push(socket), getWebSockets: () => sockets.filter(({ readyState }) => readyState === 1) };
  const sit = new Sit(ctx, {});
  return {
    async visit() { await sit.fetch(); return sockets.at(-1); },
    say: (socket, message) => sit.webSocketMessage(socket, JSON.stringify(message)),
    async leave(socket) { socket.readyState = 3; await sit.webSocketClose(socket); },
    // Lets time pass, waking the relay whenever it asked to be woken.
    async pass(time) {
      const until = now + time;
      while (alarm !== null && alarm <= until) { now = Math.max(now, alarm); alarm = null; await sit.alarm(); }
      now = until;
    },
    rows: () => database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().length ? database.prepare('SELECT * FROM sitters ORDER BY seat').all().map(row => ({ ...row })) : 'nothing',
    words: () => database.prepare('SELECT * FROM words').all(),
    alarm: () => alarm,
  };
}
const last = (socket, type) => socket.heard.filter(message => message.type === type).at(-1);
async function seatedIn(sit) {
  const socket = await sit.visit();
  sit.say(socket, { type: 'sit', token: crypto.randomUUID() });
  return socket;
}

// Three people arrive; one leaves early, one answers, one sits to the end without answering.
const sit = createSit();
const [ana, ben, eva] = [await seatedIn(sit), await seatedIn(sit), await seatedIn(sit)];
await sit.leave(ben);
sit.say(ana, { type: 'sat' });
sit.say(ana, { type: 'felt', seconds: 900 });
sit.say(ana, { type: 'word', word: 'rain, then sun 🙏' });
sit.say(ana, { type: 'word', word: 'again' });
assert.deepEqual(eva.heard.filter(({ type }) => type === 'word'), [{ type: 'word', seat: 0, word: 'rain, then sun 🙏' }], 'A few words each, once');
sit.say(eva, { type: 'sat' });
assert.deepEqual(last(eva, 'echoes').echoes, [[0, 0, 'rain, then sun 🙏'], [2, 0]], 'Whoever wakes later finds the words on their line');
await sit.leave(ana);
await sit.pass(3 * HOUR);
assert.equal(sit.rows().length, 3, 'Nothing is forgotten while someone is still here');
await sit.leave(eva);
await sit.pass(2 * HOUR);
const day = Math.floor(Date.UTC(2026, 11, 24) / DAY);
assert.deepEqual(sit.rows(), [
  { token: 'line-0', seat: 0, felt: 900, spoke: 0, day },
  { token: 'line-2', seat: 2, felt: null, spoke: 0, day },
], 'Two hours later only the lines stay, with nothing that ties them to a browser');

// Ten days later someone sits among them, in the seat of whoever left early.
await sit.pass(10 * DAY);
const lea = await seatedIn(sit);
assert.deepEqual(lea.heard[0].echoes, [[0, 10, 'rain, then sun 🙏'], [2, 10]], 'and so does whoever comes later');
assert.equal(last(lea, 'seat').seat, 1);
assert.equal(last(lea, 'felt'), undefined);
sit.say(lea, { type: 'felt', seconds: 1500 });
assert.deepEqual(last(lea, 'felt').all, [{ seat: 0, seconds: 900 }, { seat: 1, seconds: 1500 }]);
await sit.leave(lea);

// Each line fades thirty days after its own day, and then the sit is forgotten altogether.
await sit.pass(19 * DAY);
const visitor = await sit.visit();
assert.deepEqual(visitor.heard[0].echoes, [[0, 29, 'rain, then sun 🙏'], [1, 19], [2, 29]]);
await sit.leave(visitor);
await sit.pass(1 * DAY);
const nils = await sit.visit();
assert.deepEqual(nils.heard[0].echoes, [[1, 20]], 'The first lines have faded and the later one has not');
assert.deepEqual(sit.words(), [], 'and words go with their line');

const quietSit = createSit();
const only = await seatedIn(quietSit);
quietSit.say(only, { type: 'sat' });
await quietSit.leave(only);
await quietSit.pass(29 * DAY);
assert.equal(quietSit.rows().length, 1);
await quietSit.pass(2 * DAY);
assert.equal(quietSit.rows(), 'nothing', 'When the last line has faded, nothing at all is left');
assert.equal(quietSit.alarm(), null);
assert.deepEqual((await quietSit.visit()).heard[0].echoes, [], 'And its link still opens');

const passing = createSit();
await passing.leave(await seatedIn(passing));
await passing.pass(2 * HOUR);
assert.equal(passing.rows(), 'nothing', 'A sit nobody finished is forgotten in two hours');

// A phone that sleeps loses its connection but not its place, and nobody is told that it left.
const dark = createSit();
const [ida, leo, uma] = [await seatedIn(dark), await dark.visit(), await seatedIn(dark)];
const leoToken = crypto.randomUUID();
dark.say(leo, { type: 'sit', token: leoToken });
const seatsNow = () => last(uma, 'seats').seats;
assert.deepEqual([last(leo, 'seat').seat, seatsNow()], [2, [0, 1, 2]]);
dark.say(ida, { type: 'hold' });
dark.say(leo, { type: 'hold' });
await dark.leave(ida);
await dark.leave(leo);
assert.deepEqual(seatsNow(), [0, 1, 2], 'Both are still sitting');
const newcomer = await seatedIn(dark);
assert.equal(last(newcomer, 'seat').seat, 3, 'Nobody is given the place of someone asleep');
const awake = await dark.visit();
assert.deepEqual(awake.heard[0].seats, [0, 1, 2, 3]);
dark.say(awake, { type: 'sit', token: leoToken });
assert.equal(last(awake, 'seat').seat, 2, 'Whoever wakes returns to their own place');
dark.say(awake, { type: 'sat' });
await dark.leave(awake);
assert.deepEqual([seatsNow(), last(uma, 'echoes').echoes], [[0, 1, 3], [[2, 0]]], 'and after the end closes the page like anyone else');
dark.say(newcomer, { type: 'hold' });
dark.say(newcomer, { type: 'rise' });
assert.deepEqual(seatsNow(), [0, 1], 'Leaving is still leaving');
await dark.leave(newcomer);
await dark.leave(uma);
await dark.pass(2 * HOUR);
assert.deepEqual((await dark.visit()).heard[0].seats, [0], 'While someone sleeps nothing is forgotten');
await dark.pass(2 * HOUR);
assert.deepEqual((await dark.visit()).heard[0].seats, [], 'but a phone that never wakes is not waited for longer than three hours');

const gone = createSit();
const lost = await seatedIn(gone);
gone.say(lost, { type: 'hold' });
await gone.leave(lost);
await gone.pass(4 * HOUR);
assert.equal(gone.rows(), 'nothing', 'and then it is forgotten like the rest');

// On crowded water the oldest line makes room, but nobody who is here ever does.
const crowded = createSit();
for (let person = 0; person < 30; person += 1) {
  const socket = await seatedIn(crowded);
  crowded.say(socket, { type: 'word', word: 'here' });
  await crowded.leave(socket);
  if (person === 4) await crowded.pass(DAY);
}
const late = await seatedIn(crowded);
assert.equal(last(late, 'seat').seat, 0);
assert.equal(last(late, 'echoes').echoes.length, 29);
assert.equal(crowded.words().length, 29, 'The words of the oldest line went with it');
const rest = [];
for (let person = 0; person < 29; person += 1) rest.push(await seatedIn(crowded));
assert.equal(new Set([late, ...rest].map(socket => last(socket, 'seat').seat)).size, 30);
assert.equal(last(await seatedIn(crowded), 'full')?.type, 'full');
console.log('Passed: lines stay for thirty days without a trace of whose they are, everything else goes in two hours, sleeping phones keep their place, and the oldest line makes room.');
