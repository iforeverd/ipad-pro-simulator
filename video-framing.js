// Keep the base lens and camera position. The output ratio selects a window
// in the current camera view, just as cropping a larger sensor would.
export function videoCrop(fullWidth,fullHeight,aspect,x=0,y=0) {
 const width=Math.min(fullWidth,fullHeight*aspect)
 const height=width/aspect
 return {fullWidth,fullHeight,width,height,left:(fullWidth-width)/2,top:(fullHeight-height)/2,x,y}
}

export function videoPan(crop,visibleHeight) {
 const height=visibleHeight*crop.height/crop.fullHeight
 return {x:crop.x*height*crop.width/crop.height,y:-crop.y*height}
}
