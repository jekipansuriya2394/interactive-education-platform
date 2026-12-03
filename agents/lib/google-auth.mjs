import crypto from 'crypto';

/**
 * Pure Node.js Google Service Account OAuth2 JWT Client (Zero external dependencies).
 * Used by Website Analytics Agent & Integration Verifier for GA4 and Search Console APIs.
 */

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

export function parseServiceAccountJson(rawJson) {
  if (!rawJson || typeof rawJson !== 'string') {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is missing or empty');
  }
  const parsed = JSON.parse(rawJson);
  if (!parsed.client_email || !parsed.private_key) {
    throw new Error('Service Account JSON missing client_email or private_key');
  }
  return parsed;
}

export async function getGoogleAccessToken(rawJson, scopes = []) {
  const sa = parseServiceAccountJson(rawJson);
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: scopes.join(' '),
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );

  const unsigned = `${header}.${claim}`;
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(unsigned);
  sign.end();
  const signature = sign
    .sign(sa.private_key, 'base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

  const assertion = `${unsigned}.${signature}`;

  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google OAuth token exchange failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  return data.access_token;
}

export async function fetchGa4Summary(propertyId, accessToken) {
  const cleanId = String(propertyId).replace(/^properties\//, '').trim();
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${cleanId}:runReport`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      dateRanges: [{ startDate: '28daysAgo', endDate: 'today' }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'screenPageViews' },
        { name: 'bounceRate' },
        { name: 'averageSessionDuration' },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GA4 API error (${res.status}): ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const vals = data?.rows?.[0]?.metricValues || [];
  return {
    activeUsers28d: Number(vals[0]?.value || 0),
    pageViews28d: Number(vals[1]?.value || 0),
    bounceRate: Number(vals[2]?.value || 0),
    avgSessionDurationSec: Math.round(Number(vals[3]?.value || 0)),
  };
}

export async function fetchSearchConsoleSummary(siteUrl, accessToken) {
  const encodedSite = encodeURIComponent(siteUrl.trim());
  const end = new Date().toISOString().slice(0, 10);
  const start = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const url = `https://www.googleapis.com/webmasters/v3/sites/${encodedSite}/searchAnalytics/query`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      startDate: start,
      endDate: end,
      dimensions: ['query'],
      rowLimit: 10,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Search Console API error (${res.status}): ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const rows = data.rows || [];
  const totals = rows.reduce(
    (acc, r) => {
      acc.clicks += r.clicks || 0;
      acc.impressions += r.impressions || 0;
      return acc;
    },
    { clicks: 0, impressions: 0 }
  );
  return {
    clicks28d: totals.clicks,
    impressions28d: totals.impressions,
    ctrPct: totals.impressions ? Number(((totals.clicks / totals.impressions) * 100).toFixed(2)) : 0,
    topQueries: rows.slice(0, 5).map((r) => ({
      query: r.keys?.[0],
      clicks: r.clicks,
      impressions: r.impressions,
      position: Number((r.position || 0).toFixed(1)),
    })),
  };
}
