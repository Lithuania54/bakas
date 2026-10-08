// Lets the app import the pricing engine that the Supabase edge functions use (supabase/functions/_shared),
// so price maths is identical on the phone and on the server.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
const shared = path.resolve(__dirname, '../supabase/functions/_shared');

config.watchFolders = [...(config.watchFolders ?? []), shared];
config.resolver.extraNodeModules = { ...(config.resolver.extraNodeModules ?? {}), '@shared': shared };

module.exports = config;
