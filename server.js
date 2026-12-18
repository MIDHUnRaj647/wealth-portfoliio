/**
 * MI-AS Wealth - Zero-Dependency Local Auto-Save Server
 * Runs using standard Node.js libraries (no npm install required).
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'portfolio_data.json');
const JS_DATA_FILE = path.join(__dirname, 'portfolio_data.js');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
    // CORS headers for local access
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // Auto-Save API Endpoint
    if (req.url === '/api/save' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            try {
                const parsed = JSON.parse(body);
                const prettyJson = JSON.stringify(parsed, null, 2);

                // Write to portfolio_data.json
                fs.writeFileSync(DATA_FILE, prettyJson, 'utf8');

                // Also keep portfolio_data.js in sync
                const jsContent = `/**\n * MI-AS Wealth - Local Portfolio Data File\n * Auto-saved: ${new Date().toISOString()}\n */\n\nconst PORTFOLIO_DATA = ${prettyJson};\n\nif (typeof window !== 'undefined') {\n  window.PORTFOLIO_DATA = PORTFOLIO_DATA;\n}\n`;
                fs.writeFileSync(JS_DATA_FILE, jsContent, 'utf8');

                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, timestamp: new Date().toISOString() }));
                console.log(`[${new Date().toLocaleTimeString()}] Portfolio auto-saved to portfolio_data.json`);
            } catch (err) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: err.message }));
            }
        });
        return;
    }

    // Read Data API Endpoint
    if (req.url === '/api/data' && req.method === 'GET') {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, 'utf8');
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(data);
        } else {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Data file not found' }));
        }
        return;
    }

    // Proxy Mutual Fund NAV from mfapi.in (bypasses browser CORS)
    if (req.url.startsWith('/api/mf/') && req.method === 'GET') {
        const code = req.url.replace('/api/mf/', '').replace(/[^0-9]/g, '');
        if (!code) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Invalid scheme code' }));
            return;
        }
        https.get(`https://api.mfapi.in/mf/${code}/latest`, (apiRes) => {
            let body = '';
            apiRes.on('data', chunk => { body += chunk; });
            apiRes.on('end', () => {
                res.writeHead(apiRes.statusCode || 200, { 'Content-Type': 'application/json' });
                res.end(body);
            });
        }).on('error', (err) => {
            res.writeHead(502, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: err.message }));
        });
        return;
    }

    // Proxy Equity Stock Price from Yahoo Finance (bypasses browser CORS)
    if (req.url.startsWith('/api/stock/') && req.method === 'GET') {
        const rawSym = decodeURIComponent(req.url.replace('/api/stock/', '').split('?')[0]).trim().toUpperCase();
        if (!rawSym) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Invalid stock symbol' }));
            return;
        }
        const candidates = rawSym.includes('.') ? [rawSym] : [`${rawSym}.NS`, `${rawSym}.BO`, rawSym];
        const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];

        const tryFetchSymbol = (idx, hostIdx = 0) => {
            if (idx >= candidates.length) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: `Symbol ${rawSym} not found` }));
                return;
            }
            const sym = candidates[idx];
            const options = {
                hostname: hosts[hostIdx],
                path: `/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=5d`,
                headers: { 'User-Agent': 'Mozilla/5.0' }
            };
            https.get(options, (apiRes) => {
                let body = '';
                apiRes.on('data', chunk => { body += chunk; });
                apiRes.on('end', () => {
                    try {
                        const parsed = JSON.parse(body);
                        const result = parsed && parsed.chart && parsed.chart.result && parsed.chart.result[0];
                        const meta = result && result.meta;
                        const closes = (result && result.indicators && result.indicators.quote && result.indicators.quote[0] && result.indicators.quote[0].close) || [];
                        const validCloses = closes.filter(c => typeof c === 'number' && !isNaN(c));
                        const prevDayClose = validCloses.length >= 2 ? validCloses[validCloses.length - 2] : (validCloses[0] || null);
                        const lastPrice = (meta && meta.regularMarketPrice) || validCloses[validCloses.length - 1] || null;
                        if (lastPrice) {
                            res.writeHead(200, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({
                                symbol: sym,
                                price: Number(lastPrice.toFixed(2)),
                                previousClose: prevDayClose ? Number(prevDayClose.toFixed(2)) : Number(lastPrice.toFixed(2))
                            }));
                            return;
                        }
                    } catch (e) { }
                    if (hostIdx + 1 < hosts.length) {
                        tryFetchSymbol(idx, hostIdx + 1);
                    } else {
                        tryFetchSymbol(idx + 1, 0);
                    }
                });
            }).on('error', () => {
                if (hostIdx + 1 < hosts.length) {
                    tryFetchSymbol(idx, hostIdx + 1);
                } else {
                    tryFetchSymbol(idx + 1, 0);
                }
            });
        };

        tryFetchSymbol(0);
        return;
    }

    // Static File Serving
    let reqPath = req.url.split('?')[0];
    if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
    const filePath = path.join(__dirname, reqPath);

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('404 Not Found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': contentType });
        fs.createReadStream(filePath).pipe(res);
    });
});

server.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`  MI-AS Wealth Server running at: http://localhost:${PORT}`);
    console.log(`  Any edits in the dashboard will auto-save directly`);
    console.log(`  to portfolio_data.json and portfolio_data.js`);
    console.log(`======================================================\n`);
});
