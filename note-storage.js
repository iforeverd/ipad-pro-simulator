import {decodeImage} from './parameter-snapshot.js'
import {loadPhoto} from './scenes.js'

let database
function openDatabase(){
 return database??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('ipad-studio',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('studio')
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
 })
}

export async function readLocal(key){
 const db=await openDatabase()
 return new Promise((resolve,reject)=>{
  const request=db.transaction('studio').objectStore('studio').get(key)
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
 })
}

export async function writeLocal(key,value){
 const db=await openDatabase()
 return new Promise((resolve,reject)=>{
  const transaction=db.transaction('studio','readwrite')
  const store=transaction.objectStore('studio')
  if(value===undefined)store.delete(key)
  else store.put(value,key)
  transaction.oncomplete=()=>resolve()
  transaction.onabort=()=>reject(transaction.error)
 })
}

// Snapshots before paragraph formatting used a title line and two footer fields.
export function paragraphStyle(style){
 return {kind:style?.kind==='title'?'title':'body',align:['left','center','right'].includes(style?.align)?style.align:'left'}
}

export function serializeBlocks(blocks){
 return blocks.map(block=>block.image?{data:block.data,alt:block.alt}:{text:block.text,...paragraphStyle(block)})
}

export async function loadBlocks(blocks){
 if(blocks===undefined)return []
 if(!Array.isArray(blocks))throw Error('便签正文无效。')
 return Promise.all(blocks.map(async block=>{
  if(typeof block?.text==='string')return {text:block.text,...paragraphStyle(block)}
  if(typeof block?.data!=='string')throw Error('便签图片无效。')
  return {data:block.data,alt:typeof block.alt==='string'?block.alt:'',image:await decodeImage(block.data,loadPhoto)}
 }))
}
