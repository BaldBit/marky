import { NOTE_COLORS, NOTE_LABELS } from './notes';

const notes = Object.entries(NOTE_LABELS)
  .map(([type, label]) => {
    const [light, dark] = NOTE_COLORS[type as keyof typeof NOTE_LABELS];
    return `blockquote[data-note=${type}]{--note:light-dark(${light},${dark})}
blockquote[data-note=${type}]::before{content:"${label}"}`;
  })
  .join('\n');

/** The look of the app: the page as a sheet on a teal frame, light or dark like the device. */
export const WEBSITE_STYLE = `@font-face{font-family:Urbanist Variable;src:url(fonts/urbanist-ext.woff2) format("woff2");font-weight:100 900;unicode-range:U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF}
@font-face{font-family:Urbanist Variable;src:url(fonts/urbanist.woff2) format("woff2");font-weight:100 900;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212}
:root{color-scheme:light dark;--frame:#004d40;--sheet:#fff;--text:#14211e;--soft:#566864;--line:#004d4021;--accent:#00796b;--code:#f2f7f6}
@media(prefers-color-scheme:dark){:root{--frame:#00332b;--sheet:#111b19;--text:#e4ecea;--soft:#9fb2ae;--line:#cfe6e124;--accent:#4db6ac;--code:#182522}}
*{box-sizing:border-box}
body{margin:0;display:flex;min-height:100vh;font:17px/1.65 Urbanist Variable,system-ui,sans-serif;color:var(--text);background:var(--frame)}
a{color:var(--accent)}
:focus-visible{outline:2px solid currentColor;outline-offset:2px}
nav{flex:0 0 288px;position:sticky;top:0;align-self:flex-start;max-height:100vh;overflow:auto;padding:20px 12px;color:#fff;font-size:15px;font-weight:600;overflow-wrap:anywhere}
nav a,nav label{display:block;padding:6px 12px;border-radius:18px;color:inherit;text-decoration:none}
nav a:hover,nav label:hover{background:#ffffff1f}
nav a[aria-current]{color:var(--text);background:var(--sheet)}
nav label::after{content:" ▾"}
nav .home{font-size:19px;font-weight:700}
#menu,nav label{display:none}
ul.pages{list-style:none;margin:12px 0 0;padding:0}
ul.pages ul.pages{margin:0;padding-left:16px}
main{flex:1;min-width:0;margin:8px 8px 8px 0;padding:48px max(24px,calc((100vw - 296px - 760px)/2)) 96px;border-radius:18px;background:var(--sheet);overflow-wrap:break-word}
main ul.pages a{display:block;padding:4px 0}
.details{color:var(--soft);font-size:15px;margin-bottom:32px}
h1,h2,h3,h4,h5,h6{line-height:1.3;letter-spacing:-.01em;margin:1.5em 0 .5em}
h1{font-size:1.75rem}h2{font-size:1.4rem}h3{font-size:1.2rem}
main>h1:first-child,main>.cover+h1{margin:0 0 8px;font-size:2.25rem;line-height:1.2}
img,video{max-width:100%;height:auto;border-radius:8px}
li:has(>input){list-style:none;margin-left:-1.5em}
hr{border:0;border-top:1px solid var(--line);margin:2em 0}
pre{padding:12px 16px;background:var(--code);border-radius:8px;overflow:auto}
code{font-family:ui-monospace,monospace;font-size:.88em}
blockquote{margin:1em 0;padding-left:1em;border-left:3px solid var(--accent);color:var(--soft)}
blockquote[data-note]{padding:12px 16px;border-left:4px solid var(--note);border-radius:8px;color:inherit;background:color-mix(in srgb,var(--note) 10%,transparent)}
blockquote[data-note]::before{display:block;font-weight:700;color:var(--note)}
blockquote[data-note]>:first-child{margin-top:4px}
blockquote[data-note]>:last-child{margin-bottom:0}
${notes}
.cover{display:block;width:100%;height:160px;margin:0 0 24px;object-fit:cover;border-radius:12px}
details{margin:1em 0;padding:8px 16px;border:1px solid var(--line);border-radius:8px}
summary{cursor:pointer;font-weight:700}
.diagram{margin:1em 0;padding:16px;border-radius:8px;background:#fff;text-align:center;overflow:auto}
main table{display:block;overflow-x:auto;border-collapse:collapse}
th,td{padding:6px 12px;border:1px solid var(--line);text-align:left}
input[type=search]{width:100%;padding:10px 16px;border:1px solid var(--soft);border-radius:22px;font:inherit;color:inherit;background:none}
#results{list-style:none;padding:0}
#results li{margin:20px 0}
#results a{font-weight:700}
#results p{margin:0;color:var(--soft);font-size:15px}
@media(max-width:800px){body{display:block}nav{position:static;max-height:none;padding:8px 12px}nav label{display:block}#menu{display:block;position:absolute;opacity:0;pointer-events:none}#menu:focus-visible+label{outline:2px solid}#menu:not(:checked)~.pages{display:none}main{margin:0;min-height:80vh;padding:24px 20px 64px;border-radius:18px 18px 0 0}main>h1:first-child,main>.cover+h1{font-size:1.75rem}}
@media print{nav{display:none}body,main{background:none;color:#000}main{margin:0;padding:0}}
`;
