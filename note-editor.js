import {documentBlocks,contentWidth,font,typeStyles} from './notes.js'
import {paragraphStyle} from './note-storage.js'
import {loadPhoto} from './scenes.js'
import {encodeImage} from './parameter-snapshot.js'

export function createNoteEditor({onChange,busy,setBusy}){
 const $=id=>document.getElementById(id)
 const root=$('noteBlocks'),scroll=$('editorScroll'),toolbar=$('noteFormat')
 let target,width
 const isText=node=>node instanceof HTMLTextAreaElement
 const blockOf=node=>isText(node)?{text:node.value,...paragraphStyle(node.dataset)}:node.noteImage
 function read(){
  const [first,...blocks]=Array.from(root.children,blockOf)
  return {body:first.text,bodyStyle:paragraphStyle(first),blocks,recipient:'',wish:''}
 }
 function styleArea(area,style){
  const {kind,align}=paragraphStyle(style)
  Object.assign(area.dataset,{kind,align})
  const {size,weight,height}=typeStyles[kind]
  Object.assign(area.style,{font:font(size,weight),lineHeight:height+'px',textAlign:align,minHeight:height+'px'})
 }
 function makeBlock(block){
  if(!block.image){
   const area=document.createElement('textarea')
   area.value=block.text
   area.setAttribute('aria-label','便签段落')
   styleArea(area,block)
   return area
  }
  const figure=document.createElement('figure')
  figure.noteImage=block
  const img=document.createElement('img')
  img.src=block.data;img.alt=block.alt||'便签图片'
  img.style.aspectRatio=block.image.width+'/'+block.image.height
  const remove=document.createElement('button')
  remove.type='button';remove.textContent='✕';remove.setAttribute('aria-label','移除图片')
  remove.onclick=()=>{
   if(busy())return
   const before=figure.previousElementSibling
   figure.remove()
   focus(before,before.value.length)
   changed()
  }
  figure.append(img,remove)
  return figure
 }
 function sync(){
  for(const button of toolbar.querySelectorAll('[data-value]')){
   button.setAttribute('aria-pressed',String(target.dataset[button.dataset.field]===button.dataset.value))
  }
 }
 function focus(area,start=0,end=start){
  target=area;area.focus();area.setSelectionRange(start,end);sync()
 }
 function autoSize(){
  if(CSS.supports('field-sizing','content'))return
  for(const area of root.querySelectorAll('textarea')){
   area.style.height='0px'
   area.style.height=area.scrollHeight+'px'
  }
 }
 function changed(){
  autoSize()
  const first=root.firstElementChild
  first.id='bodyText'
  first.placeholder=root.children.length===1?'开始写便签…':''
  onChange(read())
 }
 function fit(){
  if(!width||!scroll.clientWidth)return
  root.style.width=width+'px'
  root.style.zoom=Math.min(1,(scroll.clientWidth-32)/width)
  autoSize()
 }
 new ResizeObserver(fit).observe(scroll)
 function populate(doc,win){
  width=contentWidth(win)
  const parts=documentBlocks(doc)
  const nodes=[]
  for(const block of parts){
   if(block.image&&!isText(nodes.at(-1)))nodes.push(makeBlock({text:''}))
   nodes.push(makeBlock(block))
  }
  if(!isText(nodes.at(-1)))nodes.push(makeBlock({text:''}))
  root.replaceChildren(...nodes)
  target=root.firstElementChild
  $('warning').textContent=''
  fit();changed();sync();scroll.scrollTop=0
 }
 function format(field,value){
  if(busy())return
  const area=target,{selectionStart:a,selectionEnd:b,value:text}=area
  const start=text.slice(0,a).lastIndexOf('\n')+1
  const next=text.indexOf('\n',b>a?b-1:b)
  const end=next<0?text.length:next
  const style=paragraphStyle(area.dataset)
  if(start)area.before(makeBlock({text:text.slice(0,start-1),...style}))
  if(end<text.length)area.after(makeBlock({text:text.slice(end+1),...style}))
  if(start||end<text.length){
   area.removeAttribute('id')
   area.placeholder=''
   area.value=text.slice(start,end)
  }
  styleArea(area,{...style,[field]:value})
  focus(area,a-start,Math.min(end,b)-start);changed()
 }
 toolbar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()}
 toolbar.onclick=e=>{
  const button=e.target.closest('[data-value]')
  if(button)format(button.dataset.field,button.dataset.value)
 }
 root.addEventListener('focusin',e=>{if(isText(e.target)){target=e.target;sync()}})
 root.oninput=changed
 scroll.onclick=e=>{
  if(e.target===scroll||e.target===root){
   const last=root.lastElementChild
   focus(last,last.value.length)
  }
 }
 root.onkeydown=e=>{
  if(e.isComposing||busy()||!isText(e.target))return
  const area=e.target,{selectionStart:a,selectionEnd:b,value:text}=area
  const prev=area.previousElementSibling,next=area.nextElementSibling
  if(e.key==='Enter'&&!e.shiftKey&&area.dataset.kind==='title'){
   e.preventDefault()
   const body=makeBlock({text:text.slice(b),align:area.dataset.align})
   area.value=text.slice(0,a);area.after(body);focus(body);changed()
  }else if(a===b){
   const back=a===0&&e.key==='Backspace',forward=b===text.length&&e.key==='Delete'
   if(back||forward){
    const sibling=back?prev:next
    if(!sibling)return
    e.preventDefault()
    if(!isText(sibling)){sibling.querySelector('button').click();return}
    const left=back?prev:area,right=back?area:next,pos=left.value.length
    if(!pos)styleArea(left,right.dataset)
    left.value+=right.value;right.remove();focus(left,pos);changed()
   }else if(!e.shiftKey&&a===0&&prev&&['ArrowUp','ArrowLeft'].includes(e.key)){
    const dest=isText(prev)?prev:prev.previousElementSibling
    e.preventDefault();focus(dest,dest.value.length)
   }else if(!e.shiftKey&&b===text.length&&next&&['ArrowDown','ArrowRight'].includes(e.key)){
    e.preventDefault();focus(isText(next)?next:next.nextElementSibling)
   }
  }
 }
 async function insert(files){
  if(!files.length||busy()||!$('editor').open)return
  const area=target,{selectionStart:a,selectionEnd:b}=area
  setBusy(true);root.inert=true
  try{
   const images=await Promise.all(files.map(async file=>{
    const image=await loadPhoto(file)
    return {image,data:encodeImage(image),alt:file.name}
   }))
   const after=makeBlock({text:area.value.slice(b),...paragraphStyle(area.dataset)})
   if(!after.value)styleArea(after,{align:area.dataset.align})
   const nodes=[]
   for(const image of images){
    if(nodes.length)nodes.push(makeBlock({text:''}))
    nodes.push(makeBlock(image))
   }
   area.value=area.value.slice(0,a)
   area.after(...nodes,after)
   root.inert=false;focus(after);changed()
   after.scrollIntoView({block:'nearest'})
   $('warning').textContent=''
  }catch{$('warning').textContent='无法打开图片，请尝试 JPG、PNG 或 WebP。'}
  finally{root.inert=false;setBusy(false)}
 }
 $('pickPhoto').onclick=()=>$('photoFile').click()
 $('photoFile').onchange=e=>{
  const files=Array.from(e.target.files);e.target.value=''
  void insert(files)
 }
 $('editor').onpaste=e=>{
  const files=Array.from(e.clipboardData.files).filter(file=>file.type.startsWith('image/'))
  if(files.length){e.preventDefault();void insert(files)}
 }
 return {read,populate,focus(){fit();focus(target)}}
}
