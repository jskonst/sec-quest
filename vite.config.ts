import { defineConfig } from 'vite';
import { assetVersion } from './tools/asset-version';

export default defineConfig({
  define: { __ASSET_VERSION__: JSON.stringify(assetVersion('public/assets')) },
});
