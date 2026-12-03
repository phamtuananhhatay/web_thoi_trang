import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.dirname(fileURLToPath(import.meta.url))
await mkdir(path.join(root, 'images'), { recursive: true })
async function json(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45000) })
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return response.json()
}
const dummy = (await json('https://dummyjson.com/products?limit=0')).products
const fake = await json('https://fakestoreapi.com/products')
// Fixed source IDs keep repeat downloads/imports stable, even when upstream order changes.
const definitions = [
  [83, 'Áo sơ mi caro xanh đen', 'ao-so-mi', 329000, 'Xanh đen', 'Cotton', ['S','M','L','XL']],
  [84, 'Áo thun thể thao Aorus', 'ao-thun', 249000, 'Trắng', 'Cotton', ['S','M','L','XL']],
  [85, 'Áo sơ mi caro nam', 'ao-so-mi', 359000, 'Đỏ đen', 'Cotton', ['S','M','L','XL']],
  [86, 'Áo sơ mi nam ngắn tay', 'ao-so-mi', 299000, 'Xanh', 'Cotton', ['S','M','L','XL']],
  [87, 'Áo sơ mi kẻ ô cổ điển', 'ao-so-mi', 389000, 'Caro', 'Cotton', ['S','M','L','XL']],
  [154, 'Kính mát gọng đen', 'kinh-mat', 199000, 'Đen', 'Acetate', ['One size']],
  [155, 'Kính mát cổ điển', 'kinh-mat', 259000, 'Nâu', 'Acetate', ['One size']],
  [156, 'Kính mát xanh đen', 'kinh-mat', 279000, 'Xanh đen', 'Acetate', ['One size']],
  [157, 'Kính thời trang dự tiệc', 'kinh-mat', 229000, 'Phối màu', 'Acetate', ['One size']],
  [158, 'Kính mát dạo phố', 'kinh-mat', 319000, 'Đen', 'Acetate', ['One size']],
  [172, 'Túi xách nữ xanh', 'tui-xach', 459000, 'Xanh', 'Da tổng hợp', ['One size']],
  [173, 'Túi da nữ Heshe', 'tui-xach', 599000, 'Nâu', 'Da tổng hợp', ['One size']],
  [174, 'Túi xách nữ thanh lịch', 'tui-xach', 649000, 'Xanh pastel', 'Da tổng hợp', ['One size']],
  [175, 'Balo da trắng', 'tui-xach', 429000, 'Trắng', 'Da tổng hợp', ['One size']],
  [176, 'Túi xách nữ đen', 'tui-xach', 499000, 'Đen', 'Da tổng hợp', ['One size']],
  [177, 'Đầm hoa dáng xòe', 'vay-dam', 890000, 'Đen hoa', 'Vải phối', ['S','M','L']],
  [178, 'Đầm đỏ cúp ngực', 'vay-dam', 749000, 'Đỏ', 'Vải phối', ['S','M','L']],
  [179, 'Đầm đen cúp ngực', 'vay-dam', 699000, 'Đen', 'Vải phối', ['S','M','L']],
  [180, 'Đầm trắng chấm bi', 'vay-dam', 559000, 'Trắng', 'Vải phối', ['S','M','L']],
  [181, 'Đầm đỏ tay dài', 'vay-dam', 799000, 'Đỏ', 'Vải phối', ['S','M','L']],
  [182, 'Bông tai pha lê xanh', 'bong-tai', 189000, 'Xanh', 'Hợp kim', ['One size']],
  [183, 'Bông tai vòng caro xanh', 'bong-tai', 219000, 'Xanh', 'Hợp kim', ['One size']],
  [184, 'Bông tai lá nhiệt đới', 'bong-tai', 169000, 'Vàng', 'Hợp kim', ['One size']],
]
const products = definitions.map(([id,name,category,price,color,material,sizes]) => {
  const source = dummy.find(p => p.id === id)
  if (!source) throw new Error(`Missing DummyJSON product ${id}`)
  return { key: `dj-${id}`, name, category, price, color, material, sizes,
    source: `https://dummyjson.com/products/${id}`, urls: source.images.slice(0, 2) }
})
const fakeDefinitions = [
  [2, 'Áo thun nam tay raglan', 'ao-thun', 229000, 'Trắng đen', 'Cotton', ['S','M','L','XL']],
  [3, 'Áo khoác cotton nam', 'ao-khoac', 589000, 'Nâu', 'Cotton', ['S','M','L','XL']],
  [4, 'Áo thun nam dài tay', 'ao-thun', 279000, 'Xanh', 'Cotton', ['S','M','L','XL']],
  [16, 'Áo khoác biker nữ', 'ao-khoac', 699000, 'Đen', 'Da tổng hợp', ['S','M','L']],
  [5, 'Vòng tay mắt xích ánh bạc', 'vong-tay', 359000, 'Bạc', 'Hợp kim', ['S','M','L']],
  [6, 'Nhẫn đính đá thanh mảnh', 'nhan', 289000, 'Bạc', 'Hợp kim', ['16','17','18','19']],
  [7, 'Nhẫn đính đá vuông', 'nhan', 329000, 'Bạc', 'Hợp kim', ['16','17','18','19']],
  [8, 'Bông tai vòng ánh hồng', 'bong-tai', 159000, 'Vàng hồng', 'Thép không gỉ', ['One size']],
]
for (const [id,name,category,price,color,material,sizes] of fakeDefinitions) {
  const source = fake.find(p => p.id === id)
  if (!source) throw new Error(`Missing Fake Store product ${id}`)
  products.push({ key: `fs-${id}`,name,category,price,color,material,sizes,
    source: `https://fakestoreapi.com/products/${id}`, urls:[source.image] })
}
for (const [key,name,category,price,color,material,sizes,photo] of [
  ['jeans','Quần jean xanh dáng thẳng','quan-jean',459000,'Xanh denim','Denim',['28','29','30','31','32'],'photo-1542272604-787c3835535d'],
  ['pants','Quần tây dáng suông','quan-tay',399000,'Be','Vải kaki',['28','29','30','31','32'],'photo-1473966968600-fa801b869a1a'],
  ['cap','Nón lưỡi trai casual','mu-non',159000,'Trắng','Cotton',['One size'],'photo-1588850561407-ed78c282e89b'],
  ['belt','Thắt lưng da cổ điển','that-lung',249000,'Nâu','Da tổng hợp',['90CM','100CM','110CM'],'photo-1624222247344-550fb60583dc'],
  ['necklace','Dây chuyền mặt nhỏ','day-chuyen',299000,'Vàng','Hợp kim',['40CM','45CM','50CM'],'photo-1599643477877-530eb83abc8e'],
]) products.push({key:`un-${key}`,name,category,price,color,material,sizes,
  source:`https://images.unsplash.com/${photo}`,
  urls:[`https://images.unsplash.com/${photo}?auto=format&fit=crop&w=900&q=85&fm=jpg`]})

for (const product of products) {
  product.slug = `aura-demo-${product.key}`
  product.description = `${product.name}. Bộ sưu tập mẫu Aura & Gem dùng để trải nghiệm chọn sản phẩm, phối đồ và đặt hàng COD. Chất liệu, màu sắc, kích cỡ và giá là dữ liệu minh họa; ảnh tham khảo từ nguồn công khai.`
  product.images = []
  for (const [index,url] of product.urls.entries()) {
    const extension = new URL(url).pathname.endsWith('.webp') ? 'webp' : new URL(url).pathname.endsWith('.png') ? 'png' : 'jpg'
    const file = `images/${product.key}-${index + 1}.${extension}`
    let bytes
    try { bytes = await readFile(path.join(root,file)) } catch {
      const response = await fetch(url, { signal:AbortSignal.timeout(45000) })
      if (!response.ok) throw new Error(`Image ${product.key}: HTTP ${response.status}`)
      bytes = Buffer.from(await response.arrayBuffer())
      await writeFile(path.join(root,file),bytes)
    }
    if (bytes.length < 1000 || bytes.length > 5*1024*1024) throw new Error(`Invalid image size: ${file}`)
    product.images.push({file,url})
  }
  delete product.urls
  console.log(`Downloaded ${product.key}: ${product.images.length} images`)
}
await writeFile(path.join(root,'catalog.json'),JSON.stringify({version:1,products},null,2)+'\n')
console.log(`Ready: ${products.length} products, ${products.reduce((n,p)=>n+p.images.length,0)} local images`)
