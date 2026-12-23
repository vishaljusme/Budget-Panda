import {releaseGuard} from "./infra/ops/web-release.mjs";
import { verifyTarget } from "./infra/ops/target.mjs";
import {execFileSync} from "node:child_process";
import {receiptReader} from "./receipt-build.js";
import { publicConfig } from "./src/project-auth.js";
import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ["VITE_", "NEXT_PUBLIC_", "SUPABASE_", "BP_EXPECT_"]), ...process.env };
  const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  if ((env.BP_CONFIG||env.BP_CONFIG_JSON) && (url || key)) throw Error("Use one source for the deployment profile.");
  const cfg = env.BP_CONFIG||env.BP_CONFIG_JSON ? JSON.parse(execFileSync(process.execPath,["infra/public-build.mjs"],{env,encoding:"utf8"})) : {};
  const project = cfg.url || url || key ? publicConfig(cfg.url||url, cfg.key||key) : null;
  const connect = (project?.url || "https:") + (cfg.public?.rates==="frankfurter"?" https://api.frankfurter.dev":"");
  const discovery = { format:"budget-panda/mobile/1",apiVersion:1,minClient:1,version:"3.3.0-preview.2",
    mode:cfg.public?.mode||(project?"managed":"browser"),site:cfg.public?.site||null,
    capabilities:["web","device",...(project?["auth","rest","pkce"]:[]),...(cfg.public?.storage && cfg.public.storage.driver!=="off"?["receipts"]:[])],project };

  verifyTarget(discovery, env);
  return {
    envPrefix: [],
    define: {
      "import.meta.env.VITE_BP_PUBLIC": JSON.stringify(cfg.public||{}),
      "import.meta.env.VITE_HEARTH_HOSTED": JSON.stringify(env.VITE_HEARTH_HOSTED === "1" ? "1" : ""),
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(project?.url || ""),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(project?.key || ""),
    },
    base: "./",
    css: { postcss: { plugins: [] } },
    build: {
      chunkSizeWarningLimit: 750, copyPublicDir: false, sourcemap: false, minify: "esbuild",
      rollupOptions: { output: {
        entryFileNames: "assets/bp-[hash:16].js",
        chunkFileNames: "assets/bp-[hash:16].js",
        assetFileNames: info => (info.names || [info.name]).some(n=>n?.endsWith(".css"))
          ? "assets/bp-[hash:16][extname]" : "assets/[name]-[hash][extname]"
      } }
    },
    plugins: [
      receiptReader(),
      releaseGuard(discovery,cfg.public?.display?.logo,env),
      {name:"mobile-discovery",generateBundle(){this.emitFile({type:"asset",fileName:"budget-panda.json",source:JSON.stringify(discovery)})}},
      {
        name: "document-policy",
        apply: "build",
        transformIndexHtml() {
          return [
            {
              tag: "meta",
              attrs: {
                "http-equiv": "Content-Security-Policy",
                content:
                  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' " +
                  connect +
                  "; base-uri 'none'; form-action 'self'",
              },
              injectTo: "head-prepend",
            },
            {
              tag: "meta",
              attrs: { name: "referrer", content: "no-referrer" },
              injectTo: "head-prepend",
            },
          ];
        },
      },
    ],
  };
});
