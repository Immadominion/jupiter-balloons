import { defineConfig } from 'vite'

export default defineConfig({
    root: '.',
    publicDir: 'static',
    server: {
        port: 5174,
        host: true
    },
    build: {
        outDir: 'dist'
    }
})
