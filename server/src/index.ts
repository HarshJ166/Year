import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { allowed, configured, createAuth, type Env } from './auth.ts';
import { parseAsk, readReceipt } from './receipt.ts';
import { parse, sync } from './sync.ts';
import { weekly } from './week.ts';

let auth: ReturnType<typeof createAuth> | undefined;
const app = new Hono<{ Bindings: Env; Variables: { user: string } }>();

app.use('/api/*', async (c, next) => {
  if (!configured(c.env)) return c.json({ error: 'Sign-in is not set up yet.' }, 503);
  auth ??= createAuth(c.env);
  c.header('Cache-Control', 'no-store');
  await next();
});
app.on(['GET', 'POST'], '/api/auth/*', (c) => auth!.handler(c.req.raw));
app.on('POST', ['/api/sync', '/api/receipt'], bodyLimit({ maxSize: 2_500_000 }), async (c, next) => {
  // Requiring JSON makes browsers refuse this request from any other site.
  if (!c.req.header('content-type')?.startsWith('application/json')) return c.json({ error: 'Send JSON.' }, 415);
  // Renewing is left to the app's own daily check, which also receives the new cookie.
  const session = await auth!.api.getSession({ headers: c.req.raw.headers, query: { disableRefresh: true } });
  if (!session) return c.json({ error: 'Sign in first.' }, 401);
  if (!allowed(c.env, session.user)) return c.json({ error: 'This app is private.' }, 403);
  c.set('user', session.user.id);
  await next();
});
app.post('/api/sync', async (c) => {
  const body = parse(await c.req.json().catch(() => null));
  if (!body) return c.json({ error: 'That request is not valid.' }, 400);
  return c.json(await sync(c.env.DB, c.get('user'), body));
});
app.post('/api/receipt', async (c) => {
  const ask = parseAsk(await c.req.json().catch(() => null));
  if (!ask) return c.json({ error: 'That request is not valid.' }, 400);
  try {
    const read = await readReceipt(c.env.AI, ask);
    return read ? c.json(read) : c.json({ error: 'It could not be read.' }, 502);
  } catch (e) {
    // Cloudflare's daily free allowance, which starts again at midnight UTC.
    const spent = /\b(3036|4006)\b|daily free allocation/i.test(String(e));
    console.error('receipt', String(e).slice(0, 200));
    return spent ? c.json({ error: 'The free allowance for today is used up.' }, 429) : c.json({ error: 'It could not be read.' }, 502);
  }
});
app.notFound((c) => c.text('Year is not set up yet.', 404));

export default Object.assign(app, {
  scheduled: (e: ScheduledController, env: Env) => weekly(env, e.scheduledTime),
});
