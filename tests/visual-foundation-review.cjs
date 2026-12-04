const assert=require('node:assert/strict'),fs=require('node:fs');
const css=fs.readFileSync('src/styles/visual-foundation-review.css','utf8');
for(const p of ['src/pages/ProjectDetailPage.tsx','src/pages/IntelligenceCenterPage.tsx'])assert(fs.readFileSync(p,'utf8').includes('../styles/visual-foundation-review.css'));
assert(!fs.readFileSync('src/pages/DashboardPage.tsx','utf8').includes('visual-foundation-review.css'));
for(const rule of [':focus-visible','button:disabled','.pf-ws-nav[hidden]','container-type:inline-size','@container glass-workspace (max-width:620px)','@container glass-workspace (max-width:390px)','prefers-reduced-motion:reduce','.pf-vf-sidebar','.pf-human-layout','.pf-gallery-stack','.pf-branch-viewport'])assert(css.includes(rule),rule);
assert(!css.includes('display:none!important}\n.pf-ws-shell .pf-ws-nav button span{display:none'));
assert.equal(require('../package.json').version,'0.40.20');
console.log('PASS visual foundation review: scoped imports, focus, hidden state, reduced motion, container-responsive rules (static checks only)');
