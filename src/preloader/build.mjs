import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const here = name => new URL(name,import.meta.url);
const read = path => readFileSync(path,'utf8').replaceAll('\r','').trimEnd();
const source = name => read(here(name));
const publish = (file,s) => writeFileSync(here('../../public/'+file),s+'\n');
const size = file => statSync(here('../../public/assets/'+file)).size;
const total = names => names.reduce((v,f)=>v+size(f),0);
const imports = new Set();
function visit(url) {
  if (imports.has(url.href)) return;
  imports.add(url.href);
  for (const [,path] of read(url).matchAll(/from ['"]([^'"]+)['"]/g)) visit(new URL(path,url));
}
visit(here('../../public/assets/app/main.js'));
const modules = [...imports].reduce((n,path)=>n+statSync(new URL(path)).size,0);
const fonts = total(['cormorant-garamond-latin-wght-normal','cormorant-garamond-latin-wght-italic','manrope-latin-wght-normal','montserrat-latin-wght-normal'].map(f=>'fonts/'+f+'.woff2'));
const manifest = ['fonts','logo','poster'].map((key,i)=>key+': '+[
  fonts,size('logo.webp'),"matchMedia('(orientation: portrait)').matches ? "+size('stills/phone-1.jpg')+' : '+size('stills/wide-1.jpg')
][i]);
const textures = ['twilight_vista','distant_mountains','landscape_valley','cliff_wall_albedo','cave_micro_detail'];
const weights = textures.map(f=>"'"+f+".webp':mobile?"+size('env/mobile/'+f+'.webp')+':'+size('env/desktop/'+f+'.webp'));
for (const f of ['s1_handL.webp','s1_handR.webp']) weights.push("'"+f+"':"+size('img/'+f));
const values = '{'+manifest.join(',')+',...(reduced?{}:{modules:'+modules+','+weights.join(',')+'})}';
const code = stripTypeScriptTypes(source('Preloader.ts')).replace('__WEIGHTS__',values);
publish('assets/app/preloader.js',code.replace(/ +/g,' ').replace(/^ +/gm,'').replace(/^\/\/.*$/gm,'').replace(/\n+/g,'\n'));
publish('assets/app/match-effects.js',source('effects.js').replace('__FLAME__', JSON.stringify(source('flame.frag.glsl'))));
const inline = '<style id="flf-critical">'+source('preloader.css').replace(/\s+/g,' ')+'</style>';
const markup = source('start.html')+'\n'+source('fragment.html');
const html = read(here('../../public/index.html'))
  .replace(/<style id="flf-critical">[\s\S]*?<\/style>/,()=>inline)
  .replace(/<!-- match:start -->[\s\S]*?<!-- match:end -->/,()=> '<!-- match:start -->\n'+markup+'\n    <!-- match:end -->');
publish('index.html',html);
console.log('Inline bytes',Buffer.byteLength(inline+markup),'controller',size('app/preloader.js'),'hero modules',modules);