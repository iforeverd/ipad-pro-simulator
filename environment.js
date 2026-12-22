// Studio Small 09, Poly Haven, CC0 https://polyhaven.com/a/studio_small_09
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import panorama from './studio.hdr'
const hdr=new HDRLoader().parse(panorama.buffer)
const environment=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,T.HalfFloatType)
environment.wrapS=T.RepeatWrapping
environment.minFilter=T.LinearMipMapLinearFilter
environment.magFilter=T.LinearFilter
environment.generateMipmaps=true
environment.needsUpdate=true

// Device-space residue, interrupted friction ridges and hairline cleaning marks.
function surfaceMap(){
 const el=document.createElement('canvas')
 el.width=2048;el.height=1536
 const g=el.getContext('2d')
 let seed=7123
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 g.fillStyle='black';g.fillRect(0,0,2048,1536)
 g.globalCompositeOperation='lighter'
 for(let k=0;k<52;k++){
   g.save()
   g.translate(rand()*2048,rand()*1536);g.rotate(rand()*6.28)
   g.scale(.5+rand()*.8,.7+rand()*.9)
   let haze=g.createRadialGradient(0,0,2,0,0,81)
   haze.addColorStop(0,'rgba(255,0,0,.22)');haze.addColorStop(1,'rgba(255,0,0,0)')
   g.fillStyle=haze;g.fillRect(-90,-90,180,180)
   for(let i=0;i<23;i++){
     let r=4+i*3.3
     g.beginPath();g.ellipse(0,i*.65,r*.76,r,0,-2.8+rand(),1.3+rand())
     g.lineWidth=.6+rand();g.strokeStyle='rgba(255,0,0,'+rand()*.36*(1-i/25)+')';g.stroke()
   }
   g.restore()
 }
 for(let i=0;i<1250;i++){
   let x=rand()*2048,y=rand()*1536
   g.fillStyle='rgba(0,255,0,'+rand()*.86+')'
   g.fillRect(x,y,1+rand(),1+rand())
   if(i<74){
     g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*95-49,y+rand()*69-33)
     g.strokeStyle='rgba(0,255,0,.29)';g.lineWidth=.6;g.stroke()
   }
 }
 let map=new T.CanvasTexture(el);map.anisotropy=4;return map
}
const residue=surfaceMap()
export {environment,residue}
import * as T from 'three'
