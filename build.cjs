const fs=require('fs')
const js=require('esbuild').buildSync({entryPoints:['studio.js'],bundle:true,loader:{'.hdr':'binary','.glsl':'text'},minify:true,write:false}).outputFiles[0].text
fs.writeFileSync('index.html',fs.readFileSync('template.html','utf8').replace('/*APP*/',()=> '/*'+['three','three-mesh-bvh','three-gpu-pathtracer'].map(name=>fs.readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n')+'\nLiquid Glass Studio https://github.com/iyinchao/liquid-glass-studio commit 7635cc9ea0eb6507d68e6e7e2129d124a91d40f8\n'+fs.readFileSync('liquid/LICENSE','utf8')+'*/\n'+js.replace(/<\/script/gi,'<\\/script')))

