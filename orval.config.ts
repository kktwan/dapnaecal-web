import { defineConfig } from 'orval';

export default defineConfig({
  api: {
    input: {
      target: process.env.ORVAL_API_DOCS || 'http://localhost:8080/v3/api-docs',
    },
    output: {
      mode: 'tags-split',
      target: 'src/api/generated',
      schemas: 'src/api/model',
      client: 'axios-functions',
      httpClient: 'axios',
      clean: true,
    },
  },
});
