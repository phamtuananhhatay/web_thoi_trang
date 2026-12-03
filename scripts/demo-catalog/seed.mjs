import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.dirname(fileURLToPath(import.meta.url))
const { products } = JSON.parse(await readFile(path.join(root,'catalog.json'),'utf8'))
const base = (process.env.DEMO_API_URL || 'http://localhost:8080/api/v1').replace(/\/$/,'')
const origin = new URL(base).origin
if (!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname)) {
  throw new Error('This demo importer only accepts a local API URL.')
}
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const assets = new Map()
for (const product of products) for (const image of product.images) {
  const bytes = await readFile(path.join(root,image.file))
  const png = bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
  const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  const webp = bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP'
  if ((!png && !jpg && !webp) || bytes.length > 5*1024*1024) throw new Error(`Invalid image ${image.file}`)
  assets.set(image.file,{bytes,hash:digest(bytes),type:png?'image/png':jpg?'image/jpeg':'image/webp'})
}
console.log(`Validated ${products.length} products, ${assets.size} local images; target ${base}`)
if (!process.argv.includes('--apply')) {
  console.log('Preview only. Pass --apply to create demo products and repair known demo photos. Existing stock is never reset.')
  process.exit(0)
}
let token
async function api(route, method='GET', body) {
  const multipart = body instanceof FormData
  const response = await fetch(`${base}${route}`,{
    method, headers:{...(token?{Authorization:`Bearer ${token}`} : {}),
      ...(body && !multipart?{'Content-Type':'application/json'}:{})},
    body:body ? multipart?body:JSON.stringify(body):undefined,
    signal:AbortSignal.timeout(45000),
  })
  if (!response.ok) throw new Error(`${method} ${route}: HTTP ${response.status} ${(await response.text()).slice(0,350)}`)
  const result = await response.json()
  return result.data
}
async function all(route) {
  const rows=[]
  for (let page=0;;page++) {
    const result=await api(`${route}${route.includes('?')?'&':'?'}page=${page}&size=50`)
    rows.push(...result.items)
    if (result.last) return rows
  }
}
token = (await api('/auth/login','POST',{
  email:process.env.DEMO_ADMIN_EMAIL || 'admin@fashionshop.com',
  password:process.env.DEMO_ADMIN_PASSWORD || 'Admin@123456',
})).accessToken
const categories = new Map()
function flatten(items) { for(const item of items) { categories.set(item.slug,item); flatten(item.children || []) } }
flatten(await api('/categories'))
for (const p of products) if (!categories.has(p.category)) throw new Error(`Missing active category ${p.category}`)
let brand = (await api('/admin/brands')).find(b=>b.name === 'Aura & Gem Demo')
if (!brand) brand = await api('/admin/brands','POST',{name:'Aura & Gem Demo',isActive:true})
if (!brand.isActive) throw new Error('Demo brand is inactive; refusing to change an existing brand automatically.')
const existing = new Map((await all('/admin/products')).map(p=>[p.slug,p]))
const summary={created:0,images:0,imports:0,repaired:0}
const verifiedHashes=new Map()
async function imageHash(url) {
  if (!verifiedHashes.has(url)) {
    const response=await fetch(new URL(url,origin),{signal:AbortSignal.timeout(15000)})
    verifiedHashes.set(url,response.ok?digest(Buffer.from(await response.arrayBuffer())):null)
  }
  return verifiedHashes.get(url)
}
async function uploadImages(id, product) {
  const current=await api(`/admin/products/${id}/images`)
  const hashes=new Set()
  for (const image of current) {
    try { hashes.add(await imageHash(image.imageUrl)) } catch { /* Broken images are preserved; add a working thumbnail. */ }
  }
  let uploaded=false
  for (const [index,image] of product.images.entries()) {
    const asset=assets.get(image.file)
    if (hashes.has(asset.hash)) continue
    const form=new FormData()
    form.set('file',new Blob([asset.bytes],{type:asset.type}),path.basename(image.file))
    form.set('isThumbnail',String(index===0))
    // Global photos are available to every size; do not invent different color photographs.
    await api(`/admin/products/${id}/images`,'POST',form)
    hashes.add(asset.hash); summary.images++; uploaded=true
  }
  return uploaded
}
for (const product of products) {
  let saved=existing.get(product.slug)
  if (!saved) {
    saved=await api('/admin/products','POST',{
      categoryId:categories.get(product.category).id,brandId:brand.id,
      name:product.name,slug:product.slug,description:product.description,basePrice:product.price,
      variants:product.sizes.map((size,i)=>({sku:`AURA-${product.key.toUpperCase()}-${i+1}`,
        color:product.color,size,material:product.material,priceOverride:null})),
    })
    summary.created++
  } else saved=await api(`/admin/products/${saved.id}`)
  await uploadImages(saved.id,product)
  for (const [index,variant] of saved.variants.entries()) {
    const note=`Aura demo initial stock v1: ${product.key}`
    const history=await all(`/admin/inventory/transactions?sku=${encodeURIComponent(variant.sku)}`)
    if (!history.some(row=>row.note===note && row.type==='IMPORT')) {
      await api('/admin/inventory/import','POST',{
        variantId:variant.id,quantity:index===saved.variants.length-1?3:15+index*5,note,
      })
      summary.imports++
    }
  }
  console.log(`Ready ${product.slug}: ${saved.variants.length} SKUs`)
}
const repairs={
  'demo-ao-thun':'fs-2', 'demo-ao-so-mi':'dj-86', 'demo-ao-khoac':'fs-3',
  'demo-quan-jean':'un-jeans', 'demo-nhan':'fs-7', 'demo-day-chuyen':'un-necklace',
  'demo-vong-tay':'fs-5', 'demo-tui':'dj-176', 'demo-kinh':'dj-155', 'demo-non':'un-cap',
  'demo-phase6-boundaries':'fs-4', 'test-phase7b-001':'dj-83',
}
for (const [slug,key] of Object.entries(repairs)) {
  const saved=existing.get(slug)
  if (saved && await uploadImages(saved.id,products.find(p=>p.key===key))) summary.repaired++
}
console.log(JSON.stringify(summary))
// Verify new products through the public API and every added image through the image server.
let skuCount=0
const expectedCategories=new Set()
const savedProducts=new Map((await all('/admin/products')).map(p=>[p.slug,p]))
for (const product of products) {
  const saved=savedProducts.get(product.slug)
  const visible=await api(`/products/${saved.id}`)
  if (visible.variants.length!==product.sizes.length || !visible.variants.every(v=>v.inStock)) {
    throw new Error(`Unexpected variants/stock for ${product.slug}`)
  }
  const thumbnail=visible.images.find(i=>i.isThumbnail)
  if (!thumbnail || !await imageHash(thumbnail.imageUrl)) throw new Error(`Broken thumbnail ${product.slug}`)
  for (const image of visible.images) if (!await imageHash(image.imageUrl)) throw new Error(`Broken image ${product.slug}`)
  skuCount+=visible.variants.length; expectedCategories.add(product.category)
}
console.log(`Verified via live public API: ${products.length} products, ${skuCount} in-stock SKUs, ${expectedCategories.size} categories; images HTTP 200.`)
