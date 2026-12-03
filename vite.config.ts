import { modelAssets } from './scripts/model-assets.mjs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), modelAssets()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Both interfaces use React. Keep its runtime independent of the lazy 3D scene.
            { name: 'react', test: /node_modules\/(react|scheduler)\//, priority: 1 },
            { name: 'three-core', test: /three\/build\/three\.core\.js$/ },
            { name: 'three-renderer', test: /three\/build\/three\.module\.js$/ },
            { name: 'react-three-fiber', test: /node_modules\/@react-three\/fiber\// },
            { name: 'react-dom', test: /node_modules\/react-dom\// },
          ],
        },
      },
    },
  },
  test: {
    exclude: ['node_modules/**', 'dist/**', 'src/models/pipeline.test.ts', 'src/models/overlap.test.ts'],
  },
})
