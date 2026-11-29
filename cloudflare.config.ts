import { defineConfig } from 'cloudflare';

export default defineConfig({
  name: 'hao-teacher-web',
  accountId: 'd40d3b9821e7021a23274f02046ab5fb',
  main: 'src/index.ts',
  compatibilityDate: '2026-11-29',
  assets: {
    directory: '.',
    binding: 'ASSETS',
  },
  d1Databases: [
    {
      binding: 'DB',
      databaseName: 'elementary-school-game',
      databaseId: 'e10c9d0d-9708-474b-9013-7983158a774b',
    },
  ],
});
