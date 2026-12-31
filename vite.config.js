import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { orbitalAll } from "./src/data/orbitalMedia.js";
import { essays } from "./src/data/essays.js";
import react from "@vitejs/plugin-react";

function slipvaultPreviewRoute() {
  const rewrite = (req, _res, next) => {
    const raw = (req.url || "").split("?")[0];
    if (raw === "/slipvault" || raw === "/slipvault/") {
      const qs = req.url?.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
      req.url = "/slipvault.html" + qs;
    }
    next();
  };
  return {
    name: "slipvault-preview-route",
    configureServer(server) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite);
    },
  };
}

const origin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : "";
if (origin && !origin.startsWith("https://")) throw new Error("SITE_URL must use HTTPS");
const headers = Object.fromEntries(readFileSync("public/_headers","utf8").replaceAll("\r","").split("\n\n")[0]
  .trim().split("\n").slice(1).map(line => {
    const i = line.indexOf(":");
    return [line.slice(0,i).trim(), line.slice(i+1).trim()];
  }));
const pages = ["/", "/slipvault", ...orbitalAll.map(item=>"/stories/"+item.slug)];
const escapeHtml = text => text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;");
const metadata = {
  name: "release-metadata",
  apply: "build",
  transformIndexHtml(html, ctx) {
    if (!origin) return html;
    const path = ctx.path.endsWith("slipvault.html") ? pages[1] : pages[0];
    return html.replace("</head>", '<link rel="canonical" href="' + origin + path + '"/>\n</head>');
  },
  enforce: "post",
  generateBundle(_,bundle) {
    if (!origin) return;
    const home = String(bundle["index.html"].source);
    for (const [i,item] of orbitalAll.entries()) {
      const path = pages[i+2];
      const {paragraphs,images} = essays[item.slug];
      const title = escapeHtml(item.title+" – "+item.description+" | Rajvardhan Jagtap");
      const description = escapeHtml(item.title+" · "+item.category+". "+paragraphs[0].slice(0,125).replace(/\s+\S*$/, "")+"…");
      const body = paragraphs.map(p=>"<p>"+escapeHtml(p)+"</p>").join("");
      const next = orbitalAll[(i+1)%orbitalAll.length];
      const source = home.replace(/<title>.*?<\/title>/,"<title>"+title+"</title>")
        .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g,(_,prefix)=>prefix+description)
        .replace(/(<meta property="og:title" content=")[^"]*/,(_,prefix)=>prefix+title)
        .replace(/(<(?:link rel="canonical" href|meta property="og:url" content)=")[^"]*/g,(_,prefix)=>prefix+origin+path)
        .replace("</head>",'<meta property="og:image" content="'+origin+images[0]+'"></head>')
        .replace(/<main>.*?<\/main>/,()=>'<main><article><h1>'+escapeHtml(item.title)+'</h1>'+body+'</article><a href="/stories/'+next.slug+'">'+escapeHtml(next.title)+'</a> · <a href="/">Portfolio</a></main>');
      this.emitFile({type:"asset",fileName:path.slice(1)+".html",source});
    }
    const urls = pages.map(path => '<url><loc>' + origin + path + '</loc></url>').join("");
    this.emitFile({type:"asset",fileName:"sitemap.xml",source:'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + '</urlset>'});
    this.emitFile({type:"asset",fileName:"robots.txt",source:'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n'});
  },
};
export default defineConfig({
  preview: { headers },
  build: {
    rollupOptions: {
      output: {
        entryFileNames: "assets/js/[name]-[hash].js",
        chunkFileNames: "assets/js/[name]-[hash].js",
      },
      input: {
        main: "index.html",
        slipvault: "slipvault.html",
      },
    },
  },
  plugins: [react(), slipvaultPreviewRoute(), metadata],
  server: {
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.gallery/**"] },
    watch: { ignored: ["**/.agents/**", "**/.gallery/**"] },
  },
});
