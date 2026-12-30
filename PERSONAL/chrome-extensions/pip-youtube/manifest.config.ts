import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest<string>({
  manifest_version: 3,
  name: 'PiP YouTube dengan Subtitle',
  short_name: 'PiP YouTube',
  version: '0.1.0',
  description: 'Tampilkan video YouTube beserta subtitlenya di jendela Picture-in-Picture.',
  minimum_chrome_version: '134',
  permissions: ['storage'],
  host_permissions: ['https://www.youtube.com/*'],
  action: {
    default_title: 'PiP YouTube',
    default_popup: 'src/popup/index.html',
  },
  content_scripts: [
    {
      matches: ['https://www.youtube.com/*'],
      js: ['src/content/main-world/index.ts'],
      run_at: 'document_idle',
      world: 'MAIN',
    },
    {
      matches: ['https://www.youtube.com/*'],
      js: ['src/content/isolated/index.ts'],
      run_at: 'document_idle',
    },
  ],
})
