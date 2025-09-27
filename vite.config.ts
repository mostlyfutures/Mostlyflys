import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [sveltekit()],
	define: {
		global: 'globalThis',
	},
	optimizeDeps: {
		include: ['crypto-js', '@storj/uplink']
	},
	server: {
		fs: {
			allow: ['..']
		}
	}
});