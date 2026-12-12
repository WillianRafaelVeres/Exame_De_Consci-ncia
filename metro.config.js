const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, name, platform) => {
  const moduleName = name === './localReadings' && context.dev !== true
    ? './localReadings.distribution'
    : name;
  return (resolve ?? context.resolveRequest)(context, moduleName, platform);
};

// Breviário: o banco SQLite do Ofício vai dentro do app como asset (assets/breviario/breviario.db).
// No navegador (só desenvolvimento), o expo-sqlite usa WebAssembly (.wasm).
for (const ext of ['db', 'wasm']) {
  if (!config.resolver.assetExts.includes(ext)) config.resolver.assetExts.push(ext);
}

// O expo-sqlite para web precisa de SharedArrayBuffer, que exige estes cabeçalhos.
// Vale só para o servidor de desenvolvimento (expo start --web).
config.server = config.server || {};
const previous = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const base = previous ? previous(middleware, server) : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return base(req, res, next);
  };
};

module.exports = config;
