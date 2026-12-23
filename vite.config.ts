import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [react()], base: './' }) // relative links work at any address, including GitHub Pages
