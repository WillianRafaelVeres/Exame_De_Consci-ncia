const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Breviário: o banco SQLite do Ofício vai dentro do app como asset (assets/breviario/breviario.db).
if (!config.resolver.assetExts.includes('db')) {
  config.resolver.assetExts.push('db');
}

module.exports = config;
