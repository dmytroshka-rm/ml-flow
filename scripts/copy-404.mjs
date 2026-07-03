// SPA-fallback для GitHub Pages: 404.html = зібраний index.html (із правильними hashed-шляхами).
import { copyFileSync, existsSync } from 'node:fs'

if (!existsSync('dist/index.html')) {
  console.error('dist/index.html не знайдено — спочатку `vite build`.')
  process.exit(1)
}
copyFileSync('dist/index.html', 'dist/404.html')
console.log('✓ dist/404.html створено з dist/index.html')
