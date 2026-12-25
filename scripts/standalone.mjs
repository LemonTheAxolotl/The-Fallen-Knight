import {readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync} from 'node:fs'
import {join} from 'node:path'

// Emit a second distribution with no module or asset fetches, for file:// play.
// The normal Vite output remains intact for serving from any relative base.
const read = file=>readFileSync(join('dist',file),'utf8')
const data = (file,mime) => 'data:'+mime+';base64,'+readFileSync(join('dist',file)).toString('base64')
let html = read('index.html')
const scripts = /<script [^>]*src="([^"]+\.js)"[^>]*><\/script>/g
const sheets = /<link rel="stylesheet" [^>]*href="([^"]+\.css)"[^>]*>/g
if([...html.matchAll(scripts)].length!==1||[...html.matchAll(sheets)].length!==1)
  throw Error('Expected a single game module and stylesheet. Check Vite output.')
html=html.replace(scripts,(_,file)=>'<script type="module">'+read(file).replace(/<\/script/gi,'<\\/script')+'</script>')
html=html.replace(sheets,(_,file)=>{
  const css=read(file).replace(/url\(\.\/([^)]+\.(woff2?))\)/g,(_,font,ext)=>
    'url('+data('assets/'+font,'font/'+ext)+')')
  return '<style>'+css+'</style>'
})
html=html.replaceAll('./crest.svg',data('crest.svg','image/svg+xml'))
const licenses=readdirSync('dist/licenses').map(name=>name+'\n'+read('licenses/'+name)).join('\n\n')
html=html.replace('</body>',()=>'<pre hidden>'+licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></body>')
writeFileSync('Play The Fallen Knight.html',html)
mkdirSync('docs',{recursive:true})
copyFileSync('Play The Fallen Knight.html','docs/index.html')
writeFileSync('docs/.nojekyll','')
console.log('GitHub Pages game written to docs/index.html')
console.log('Portable game written to Play The Fallen Knight.html')
