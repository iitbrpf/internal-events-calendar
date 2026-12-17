import fs from 'node:fs';
import path from 'node:path';

/**
 * Phase 6 — Live Supabase RLS, Auth, RPC & Storage Security Test Runner
 * Tests directly against Supabase REST/Auth/Storage APIs (completely independent of the React frontend).
 *
 * Usage:
 *   node scripts/security-audit.mjs
 */

const envPath = path.resolve(process.cwd(), '.env');
if (!fs.existsSync(envPath)) {
  console.error('ERROR: .env file not found in project root.');
  process.exit(1);
}

const env = {};
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const idx = trimmed.indexOf('=');
  if (idx > 0) env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
}

const SUPABASE_URL = env.VITE_SUPABASE_URL;
const ANON_KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !ANON_KEY) {
  console.error('ERROR: Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env');
  process.exit(1);
}

const results = [];

async function testCase(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, passed: true, detail });
    console.log(`  [PASS] ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    results.push({ name, passed: false, detail: err.message });
    console.log(`  [FAIL] ${name} — ${err.message}`);
  }
}

const anonHeaders = {
  apikey: ANON_KEY,
  Authorization: `Bearer ${ANON_KEY}`,
  'Content-Type': 'application/json',
};

console.log(`\nRunning Live Supabase Security Audit against ${SUPABASE_URL}\n`);

// 1. Public events visibility (anon sees ONLY PUBLISHED events)
await testCase('Anon SELECT events returns only PUBLISHED rows', async () => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/events?select=id,status&limit=50`, {
    headers: anonHeaders,
  });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  const rows = await res.json();
  const leaked = rows.filter((r) => r.status !== 'PUBLISHED');
  if (leaked.length > 0) {
    throw new Error(`Leaked ${leaked.length} non-PUBLISHED event(s)!`);
  }
  return `${rows.length} published event(s) visible, 0 unpublished leaked`;
});

// 2. Anon cannot read internal tables
for (const table of ['profiles', 'audit_logs', 'event_approvals', 'import_jobs']) {
  await testCase(`Anon blocked from reading ${table}`, async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=id&limit=5`, {
      headers: anonHeaders,
    });
    if (res.status === 401 || res.status === 403) {
      return `HTTP ${res.status} denied`;
    }
    const body = await res.json();
    if (Array.isArray(body) && body.length === 0) {
      return '0 rows returned (RLS enforced)';
    }
    throw new Error(`Unexpected access: HTTP ${res.status} ${JSON.stringify(body).slice(0, 120)}`);
  });
}

// 2b. Included names are public, but recipient emails and messages must not be
await testCase('Anon blocked from reading notification recipient emails', async () => {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/event_notifications?select=recipient_email,message&limit=1`,
    { headers: anonHeaders }
  );
  if (res.status === 401 || res.status === 403) return `HTTP ${res.status} denied`;
  throw new Error(`Expected 401/403, got HTTP ${res.status}. Apply migration 0013.`);
});

// 3. Anon cannot INSERT an event directly
await testCase('Anon blocked from inserting into events', async () => {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/events`, {
    method: 'POST',
    headers: { ...anonHeaders, Prefer: 'return=representation' },
    body: JSON.stringify({
      title: 'Unauthorized Anon Event',
      start_date: '2026-12-25T09:00:00+05:30',
      end_date: '2026-12-25T17:00:00+05:30',
      status: 'PUBLISHED',
    }),
  });
  if (res.status === 401 || res.status === 403) {
    return `HTTP ${res.status} rejected`;
  }
  throw new Error(`Expected 401/403, got HTTP ${res.status}`);
});

// 4. Anon cannot DELETE events
await testCase('Anon blocked from deleting events', async () => {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/events?id=eq.00000000-0000-0000-0000-000000000000`,
    {
      method: 'DELETE',
      headers: anonHeaders,
    }
  );
  if (res.status === 401 || res.status === 403) {
    return `HTTP ${res.status} rejected`;
  }
  throw new Error(`Expected 401/403, got HTTP ${res.status}`);
});

// 5. Anon cannot invoke any workflow RPC
for (const rpc of [
  'submit_event_for_approval',
  'return_rejected_to_draft',
  'approve_event',
  'reject_event',
  'publish_event',
]) {
  await testCase(`Anon blocked from calling RPC ${rpc}`, async () => {
    const body =
      rpc === 'reject_event'
        ? { p_event_id: '00000000-0000-0000-0000-000000000000', p_comments: 'hack' }
        : { p_event_id: '00000000-0000-0000-0000-000000000000' };
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${rpc}`, {
      method: 'POST',
      headers: anonHeaders,
      body: JSON.stringify(body),
    });
    if (res.status === 401 || res.status === 403) {
      return `HTTP ${res.status} permission denied`;
    }
    throw new Error(`Expected 401/403, got HTTP ${res.status}`);
  });
}

// 6. Anon cannot upload to event-banners storage
await testCase('Anon blocked from uploading to event-banners storage', async () => {
  const res = await fetch(
    `${SUPABASE_URL}/storage/v1/object/event-banners/anon-test.png`,
    {
      method: 'POST',
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        'Content-Type': 'image/png',
      },
      body: new Uint8Array([137, 80, 78, 71]),
    }
  );
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    return `HTTP ${res.status} upload rejected`;
  }
  throw new Error(`Expected 400/401/403, got HTTP ${res.status}`);
});

// 7. Public signup check
await testCase('Public self-signup is disabled in Supabase Auth', async () => {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: ANON_KEY },
  });
  if (res.status !== 200) throw new Error(`Auth settings returned HTTP ${res.status}`);
  const settings = await res.json();
  if (settings.disable_signup === true) {
    return 'disable_signup = true';
  }
  throw new Error(
    'disable_signup is FALSE! Disable "Allow new users to sign up" in Supabase Dashboard -> Authentication -> Sign In / Providers.'
  );
});

const passed = results.filter((r) => r.passed).length;
const failed = results.length - passed;
console.log(`\nSummary: ${passed}/${results.length} passed, ${failed} failed.\n`);
process.exit(failed > 0 ? 1 : 0);
