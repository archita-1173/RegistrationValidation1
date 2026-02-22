const path = require('path');
const fs = require('fs-extra');
const { marked } = require('marked');

const docsPath = path.join(__dirname, '..', '..', 'API_DOCUMENTATION.md');

const docsHtmlTemplate = (baseUrl, body) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Driver Registration Validation API</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif; line-height: 1.6; color: #333; max-width: 900px; margin: 0 auto; padding: 24px; background: #f8f9fa; }
    h1 { border-bottom: 2px solid #0d6efd; padding-bottom: 8px; }
    h2 { margin-top: 28px; color: #0d6efd; }
    h3 { margin-top: 20px; color: #495057; }
    pre, code { background: #e9ecef; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
    pre { padding: 16px; overflow-x: auto; }
    pre code { padding: 0; background: none; }
    a { color: #0d6efd; }
    hr { border: none; border-top: 1px solid #dee2e6; margin: 24px 0; }
    .nav { margin-bottom: 24px; padding: 12px; background: #fff; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
    .nav a { margin-right: 16px; }
  </style>
</head>
<body>
  <nav class="nav">
    <a href="${baseUrl}/api/health">Health</a>
    <a href="${baseUrl}/api/registrations">Registrations</a>
    <a href="${baseUrl}/api/docs">API Docs</a>
  </nav>
  <div class="content">${body}</div>
</body>
</html>`;

exports.getDocsHtml = (req, res) => {
  try {
    if (!fs.existsSync(docsPath)) {
      return res.status(404).type('text/html').send(
        '<!DOCTYPE html><html><head><meta charset="utf-8"><title>API Docs</title></head><body><h1>API Documentation not found</h1><p>API_DOCUMENTATION.md is missing.</p></body></html>'
      );
    }
    const md = fs.readFileSync(docsPath, 'utf8');
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const mdWithBaseUrl = md.replace(/http:\/\/localhost:5000/g, baseUrl);
    const body = typeof marked.parse === 'function' ? marked.parse(mdWithBaseUrl) : marked(mdWithBaseUrl);
    res.type('html').send(docsHtmlTemplate(baseUrl, body));
  } catch (err) {
    console.error('Docs route error:', err);
    res.status(500).type('text/html').send(
      '<!DOCTYPE html><html><body><h1>Error loading documentation</h1><pre>' + (err && err.message) + '</pre></body></html>'
    );
  }
};

exports.getDocsJson = (req, res) => {
  try {
    if (!fs.existsSync(docsPath)) {
      return res.status(404).json({ error: 'API_DOCUMENTATION.md not found' });
    }
    const md = fs.readFileSync(docsPath, 'utf8');
    res.json({ markdown: md, baseUrl: `${req.protocol}://${req.get('host')}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
