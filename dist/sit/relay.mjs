const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const RELAY = local ? 'ws://localhost:8787' : 'wss://in-flow-relay.provatidis.workers.dev';

// Keeps a quiet connection to the others in a sit, and finds its way back when it drops.
export function joinRelay(id, on) {
  let socket = null;
  let token = null;
  let answer = null;
  let said = null;
  let done = false;
  let holding = false;
  let retry = 0;
  let timer = null;
  let heardAt = 0;
  let checkedAt = 0;
  let begunAt = 0;
  let finished = false;

  const open = () => socket?.readyState === WebSocket.OPEN;
  const say = message => { if (open()) socket.send(JSON.stringify(message)); };

  function connect() {
    clearTimeout(timer);
    if (finished || open()) return;
    // An attempt that began while the phone slept can hang half made, and is then given up.
    if (socket?.readyState === WebSocket.CONNECTING && Date.now() - begunAt < 15000) return;
    const stuck = socket;
    socket = null;
    stuck?.close();
    begunAt = Date.now();
    let current;
    try { current = new WebSocket(`${RELAY}/${id}`); } catch { return again(); }
    socket = current;
    current.addEventListener('message', ({ data }) => {
      if (current !== socket) return;
      heardAt = Date.now();
      if (data === 'pong') return;
      const message = JSON.parse(data);
      if (message.type === 'hello') {
        retry = 0;
        on.reach(true);
        on.clock(message.now - Date.now());
        on.echoes(message.echoes ?? []);
        on.seats(message.seats, true);
        if (token) say({ type: 'sit', token });
      } else if (message.type === 'seats') on.seats(message.seats);
      else if (message.type === 'echoes') on.echoes(message.echoes);
      else if (message.type === 'seat') {
        on.seat(message.seat);
        if (done) say({ type: 'sat' }); else if (holding) say({ type: 'hold' });
        if (answer !== null) say({ type: 'felt', seconds: answer });
        if (said !== null) say({ type: 'word', word: said });
      } else if (message.type === 'full') on.full();
      else if (message.type === 'felt') on.felt(message.all);
      else if (message.type === 'word') on.word(message.seat, message.word);
    });
    current.addEventListener('close', ({ code }) => {
      if (current !== socket) return;
      socket = null;
      if (code === 4000) finished = true;
      if (finished) return;
      on.reach(false);
      again();
    });
  }

  // A sleeping phone keeps its place without a connection, so it only looks for one now and then.
  const asleep = () => holding && document.hidden;
  function again() {
    retry += 1;
    clearTimeout(timer);
    timer = setTimeout(connect, Math.min(asleep() ? 60000 : 15000, 500 * 2 ** retry) * (.7 + Math.random() * .6));
  }

  // A phone can lose its connection without ever being told, so silence counts as a loss.
  function renew() {
    const lost = socket;
    socket = null;
    lost?.close();
    connect();
  }
  function check(patience) {
    if (open() && Date.now() - heardAt > patience) { on.reach(false); renew(); }
    else if (open()) socket.send('ping');
    else connect();
  }
  const pulse = setInterval(() => {
    if (asleep() && Date.now() - checkedAt < 55000) return;
    checkedAt = Date.now();
    check(asleep() ? 150000 : 55000);
  }, 20000);
  // Someone who opens their eyes wants the others at once, so a connection that doesn't answer is
  // replaced without waiting any longer.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (!open()) { retry = 0; renew(); return; }
    const asked = Date.now();
    const current = socket;
    check(150000);
    setTimeout(() => { if (open() && socket === current && heardAt < asked) { on.reach(false); renew(); } }, 3000);
  });
  addEventListener('online', renew);
  connect();

  return {
    sit(mine) {
      token = mine;
      answer = said = null;
      done = holding = false;
      say({ type: 'sit', token });
    },
    // From now on your place stays yours, even when this phone sleeps and drops the connection.
    hold() {
      if (token === null || done) return;
      holding = true;
      say({ type: 'hold' });
    },
    // You sat to the end, and your line stays on the water.
    sat() { done = true; say({ type: 'sat' }); },
    felt(seconds) { answer = seconds; say({ type: 'felt', seconds }); },
    // What was written while the connection was down is sent when it comes back.
    word(word) { said = word; say({ type: 'word', word }); },
    // Gives up the seat but keeps watching, so that you can come back.
    rise() {
      this.goodbye();
      token = null;
      holding = false;
      renew();
    },
    // Without it, someone who closes the page would seem to be asleep.
    goodbye() { if (token !== null) say({ type: 'rise' }); },
    finish() { finished = true; clearInterval(pulse); clearTimeout(timer); socket?.close(); },
  };
}
