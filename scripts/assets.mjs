import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const dest = 'public/media/'
mkdirSync(dest,{ recursive:true })
const crops = {
  hero:[795,50,645,685], logo:[146,6109,126,126], about:[144,792,552,562],
  values:[788,2744,652,467], quality:[155,3278,516,630], team:[730,3964,588,256],
  contact:[814,5419,626,651],
  light:[50,331,133,117], paint:[202,332,132,116], clean:[352,332,131,116],
  garden:[502,332,131,116], ac:[653,332,131,116]
}
for (let i=0;i<10;i++) crops['service'+i] = [i%2?740:153,1566+147*Math.floor(i/2),113,113]
for (let i=0;i<4;i++) crops['project'+i] = [122+300*i,4872,294,442]
for (const [key,[x,y,w,h]] of Object.entries(crops)){
  execFileSync('ffmpeg',['-loglevel','error','-y','-i','Desktop - 1.png','-vf',`crop=${w}:${h}:${x}:${y}:exact=1`,'-q:v','94',dest+key+'.webp'])
}
for(const [i,suffix] of ['','-1','-2'].entries()) copyFileSync('Ellipse 235'+suffix+'.png',dest+'avatar'+i+'.png')
copyFileSync('”.png',dest+'quote.png')

const fonts='public/fonts/'
mkdirSync(fonts,{recursive:true})
let css=''
for(const family of ['montserrat','dancing-script','be-vietnam-pro']){
  const variable=family!=='be-vietnam-pro'
  const dir='node_modules/@fontsource'+(variable?'-variable':'')+'/'+family+'/'
  copyFileSync(dir+'LICENSE',fonts+family+'.txt')
  for(const wt of variable?['wght']:[400,500,600,700]){
    for(const sub of ['latin','latin-ext','vietnamese']){
      const file=family+'-'+sub+'-'+wt+'-normal.woff2'
      copyFileSync(dir+'files/'+file,fonts+file)
      const range={latin:'U+0000-00FF,U+2000-206F,U+20AC', 'latin-ext':'U+0100-02FF,U+0300-036F',vietnamese:'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'}[sub]
      css+=`@font-face{font-family:${family};font-display:swap;font-weight:${variable?'100 900':wt};src:url('./${file}');unicode-range:${range}}\n`
    }
  }
}
writeFileSync(fonts+'fonts.css',css)
const icons = 'arrow-left arrow-right arrow-up arrow-down chevron-left chevron-right chevron-down circle-check check phone mail map-pin menu x clock-3 handshake shield-check timer sprout coins calendar-days send maximize-2 external-link plus trash-2 pencil log-out settings inbox images panels-top-left star users wrench lock-keyhole download upload search refresh-cw eye heart list-ordered save grip-vertical'.split(' ')
const symbols=icons.map(name=>{
  const svg=readFileSync('node_modules/lucide-static/icons/'+name+'.svg','utf8')
  return '<symbol id="'+name+'" viewBox="0 0 24 24">'+svg.split('viewBox="0 0 24 24"')[1].split('>\n').slice(1).join('>\n').split('</svg>')[0]+'</symbol>'
})
writeFileSync('public/icons.svg','<svg xmlns="http://www.w3.org/2000/svg">'+symbols.join('\n')+'</svg>')
copyFileSync('node_modules/lucide-static/LICENSE','public/icons-license.txt')
