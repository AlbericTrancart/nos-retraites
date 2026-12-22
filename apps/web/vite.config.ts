import { cloudflare } from "@cloudflare/vite-plugin";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { llmsTxt, sitemap } from "./src/site";

/** Écrit le plan du site et llms.txt à côté des fichiers statiques, depuis la table des pages. */
function siteFiles(): Plugin {
	return {
		name: "site-files",
		generateBundle() {
			if (this.environment.name !== "client") return;
			const date = new Date().toISOString().slice(0, 10);
			this.emitFile({
				type: "asset",
				fileName: "sitemap.xml",
				source: sitemap(date),
			});
			this.emitFile({
				type: "asset",
				fileName: "llms.txt",
				source: llmsTxt(),
			});
		},
	};
}

const config = defineConfig({
	plugins: [
		cloudflare({ viteEnvironment: { name: "ssr" } }),

		tanstackStart(),
		viteReact(),
		siteFiles(),
	],
});

export default config;
