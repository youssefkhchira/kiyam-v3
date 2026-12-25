const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The browser Signal store loads its SQLCipher engine as a Wasm asset.
if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

const previousEnhanceMiddleware = config.server.enhanceMiddleware;

config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhanced = previousEnhanceMiddleware
    ? previousEnhanceMiddleware(middleware, metroServer)
    : middleware;

  return (req, res, next) => {
    const requestUrl = req.url || '';
    const isWasmRequest = /\\.wasm(?:$|[?#])/i.test(requestUrl);
    const isWorkerRequest = /worker/i.test(requestUrl);

    // SQLite's OPFS worker requires cross-origin isolation.
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');

    // A module worker uses the CSP delivered with the worker response.
    // Keep this narrowly scoped so Expo's page/HMR scripts are not restricted.
    if (isWorkerRequest) {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'",
      );
    }

    if (isWasmRequest) {
      res.setHeader('Content-Type', 'application/wasm');
    }

    // Ensure Metro cannot replace the Wasm MIME type later in the response.
    if (isWasmRequest) {
      const originalWriteHead = res.writeHead;
      res.writeHead = function (...args) {
        this.setHeader('Content-Type', 'application/wasm');
        return originalWriteHead.apply(this, args);
      };
    }

    return enhanced(req, res, next);
  };
};

module.exports = config;
