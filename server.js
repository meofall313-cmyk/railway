/**
 * BSGold Proxy — Railway
 *
 * Deploy on Railway:
 * 1. Sign up at https://railway.com (GitHub login works)
 * 2. New Project → New
 * 3. Choose "Node.js" template OR "Upload a Dockerfile"
 * 4. Upload these files: package.json + server.js
 * 5. Railway auto-starts the Node.js server
 * 6. URL: https://<app-name>.up.railway.app
 *
 * Endpoint: https://<app-name>.up.railway.app/?url=<encoded-target-url>
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;

function fetchTarget(targetUrl, callback) {
  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch (e) {
    return callback(new Error('Invalid URL'));
  }

  if (parsed.protocol !== 'https:') {
    return callback(new Error('Only HTTPS URLs allowed'));
  }

  const options = {
    hostname: parsed.hostname,
    port: parsed.port || 443,
    path: parsed.pathname + parsed.search,
    method: 'GET',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 ' +
        'Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json',
      'Accept-Encoding': 'identity',
    },
    timeout: 15000,
  };

  const req = https.request(options, (res) => {
    let body = '';
    res.on('data', (chunk) => {
      body += chunk;
      if (body.length > 5000000) {
        res.destroy();
        callback(new Error('Response too large'));
      }
    });
    res.on('end', () => callback(null, res.statusCode, body, res.headers));
  });

  req.on('error', (e) => callback(e));
  req.on('timeout', () => {
    req.destroy();
    callback(new Error('Request timeout'));
  });
  req.end();
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url, `http://${req.headers.host}`);
  const targetUrl = reqUrl.searchParams.get('url');

  if (!targetUrl) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('BSGold Proxy is running. Use: /?url=<encoded-url>\n');
    return;
  }

  fetchTarget(targetUrl, (err, status, body, headers) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: String(err), url: targetUrl }));
      return;
    }

    const contentType =
      headers && headers['content-type']
        ? headers['content-type']
        : 'application/json';

    res.writeHead(status, { 'Content-Type': contentType });
    res.end(body);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`BSGold Proxy running on port ${PORT}`);
});
