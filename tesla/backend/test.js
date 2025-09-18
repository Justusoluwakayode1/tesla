// Simple script to test auth endpoints with fetch (Node 18+)
// Usage: node test.js [baseUrl]
// Example: node test.js http://localhost:8080

const baseUrl = process.argv[2] || process.env.BASE_URL || 'http://localhost:8080';
const api = `${baseUrl.replace(/\/$/, '')}/api/auth`;

async function request(path, options = {}) {
  const url = `${api}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  let body;
  try {
    body = await res.json();
  } catch (_) {
    body = { parseError: true, text: await res.text().catch(() => '') };
  }
  return { status: res.status, ok: res.ok, body };
}

(async () => {
  console.log('Base URL:', baseUrl);

  const unique = Date.now();
  const payload = {
    username: `testuser_${unique}`,
    email: `test_${unique}@example.com`,
    password: 'TestPass123!'
  };

  console.log('\n--- Signup ---');
  const signup = await request('/signup', { method: 'POST', body: JSON.stringify(payload) });
  console.log('Status:', signup.status, 'OK:', signup.ok);
  console.log('Response:', signup.body);

  // Fall back to /register if /signup failed (in case server isn't updated)
  let token = signup.body?.token;
  if (!signup.ok) {
    console.log('\n/ signup failed, trying /register as fallback');
    const reg = await request('/register', { method: 'POST', body: JSON.stringify(payload) });
    console.log('Register Status:', reg.status, 'OK:', reg.ok);
    console.log('Register Response:', reg.body);
    token = reg.body?.token;
  }

  console.log('\n--- Login ---');
  const login = await request('/login', { method: 'POST', body: JSON.stringify({ email: payload.email, password: payload.password }) });
  console.log('Status:', login.status, 'OK:', login.ok);
  console.log('Response:', login.body);
  const loginToken = login.body?.token || token;

  if (loginToken) {
    console.log('\n--- Verify ---');
    const verify = await request('/verify', { method: 'GET', headers: { Authorization: `Bearer ${loginToken}` } });
    console.log('Status:', verify.status, 'OK:', verify.ok);
    console.log('Response:', verify.body);
  } else {
    console.log('\nSkipping verify: no token available.');
  }
})().catch((err) => {
  console.error('Test script error:', err);
  process.exitCode = 1;
});



