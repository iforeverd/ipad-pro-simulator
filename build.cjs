const fs=require('fs')
const icons='\nToolbar glyphs in notes.js: Ionicons v8.1.1 (MIT) Copyright (c) 2015-present Ionic (http://ionic.io/) and Phosphor Icons v2.1.1, Bold weight (MIT) Copyright (c) 2023 Phosphor Icons. Both licensed under the MIT License; see https://github.com/ionic-team/ionicons and https://github.com/phosphor-icons/core for the full permission notice.\n'
const js=require('esbuild').buildSync({entryPoints:['studio.js'],bundle:true,loader:{'.hdr':'binary','.glsl':'text'},minify:true,write:false}).outputFiles[0].text
fs.writeFileSync('index.html',fs.readFileSync('template.html','utf8').replace('/*APP*/',()=> '/*'+['three','three-mesh-bvh','three-gpu-pathtracer'].map(name=>fs.readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n')+'\nLiquid Glass Studio https://github.com/iyinchao/liquid-glass-studio commit 7635cc9ea0eb6507d68e6e7e2129d124a91d40f8\n'+fs.readFileSync('liquid/LICENSE','utf8')+icons+'*/\n'+js.replace(/<\/script/gi,'<\\/script')))

