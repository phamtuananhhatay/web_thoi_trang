import { Link, useOutletContext } from 'react-router'
import type { CategoryData } from '../hooks/useCategories'
import { FeatureStory } from '../components/home/FeatureStory'
import { ProductList } from '../components/shop/ProductList'
import { LoadingState, EmptyState, ErrorState } from '../components/ui/DataState'

export function HomePage() {
  const catalog = useOutletContext<CategoryData>()
  return (
    <div>
      <section className="relative overflow-hidden bg-[#ede3d6]">
        <img src="/images/hero.png" alt="Túi xách đen, áo lụa và trang sức trên nền đá sáng" width={1672} height={941}
          fetchPriority="high" className="h-80 w-full object-cover object-left md:absolute md:inset-0 md:h-full" />
        <div className="relative mx-auto grid max-w-7xl px-5 md:min-h-[38rem] md:grid-cols-2 sm:px-8 lg:min-h-[43rem]">
          <div className="space-y-7 py-12 md:col-start-2 md:self-center md:py-20 md:pl-12">
            <h1 className="max-w-lg font-brand text-5xl leading-relaxed text-stone-950 lg:text-6xl">Lưu dấu nét riêng</h1>
            <p className="max-w-sm text-lg leading-8 text-stone-800">Thời trang và trang sức, cùng bạn kể câu chuyện phong cách mỗi ngày.</p>
            <Link to="/shop" className="button button-primary">Khám phá sản phẩm</Link>
          </div>
        </div>
      </section>

      <div id="our-story" className="scroll-mt-8">
        <FeatureStory image="/images/fashion.png" alt="Trang phục màu kem, áo khoác đen và túi xách trong ánh sáng tự nhiên" title="Phong cách từ những lựa chọn giản đơn">
          Mỗi ngày là một dịp để tìm thấy cách thể hiện bản thân. Bắt đầu từ một bộ trang phục bạn yêu thích, thêm chút tương phản và hoàn thiện bằng những phụ kiện phù hợp.
        </FeatureStory>
        <FeatureStory image="/images/jewelry.png" alt="Khuyên tai vàng và dây ngọc trai trên vải linen" title="Điểm nhấn trong từng chi tiết" reverse>
          Một đôi khuyên tai, một chiếc nhẫn hay một sợi dây chuyền có thể tạo nên điểm nhấn cho cả bộ trang phục. Khám phá trang sức và phụ kiện theo cách riêng của bạn.
        </FeatureStory>
      </div>

      <section className="bg-nude px-5 py-16 sm:px-8 md:py-24">
        <div className="mx-auto max-w-3xl space-y-7 text-center">
          <h2 className="font-brand text-4xl leading-relaxed sm:text-5xl">Vẻ đẹp đến từ sự hài hòa</h2>
          <p className="text-lg leading-8 text-stone-700">Aura &amp; Gem hướng đến sự kết nối giữa trang phục, trang sức và cá tính. Những lựa chọn vừa vặn với bạn sẽ tạo nên một phong cách thoải mái và tự nhiên.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/shop" className="button button-primary">Tìm phong cách của bạn</Link>
          </div>
        </div>
      </section>

      <section id="collections" className="mx-auto max-w-6xl space-y-10 px-5 py-16 sm:px-8 md:py-24">
        <div className="space-y-4 text-center"><h2 className="font-brand text-4xl sm:text-5xl">Khám phá danh mục</h2><p className="text-stone-600">Từ trang phục đến những điểm nhấn hoàn thiện phong cách.</p></div>
        {catalog.loading && <LoadingState message="Đang tải danh mục…" />}
        {catalog.error && <ErrorState message={catalog.error} onRetry={catalog.retry} />}
        {!catalog.loading && !catalog.error && catalog.categories.length === 0 && <EmptyState message="Hiện chưa có danh mục được mở bán." />}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.categories.map((category) => {
            const image = category.slug === 'trang-suc' ? 'jewelry' : category.slug === 'quan-ao' ? 'fashion' : 'hero'
            return <Link key={category.id} to={`/shop?${new URLSearchParams({ categoryId: String(category.id) })}`} className="group block border border-stone-200 bg-white">
              <img src={`/images/${image}.png`} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover" width={1120} height={1400} />
              <div className="flex items-center justify-between gap-3 p-5"><h3 className="text-xl font-medium">{category.name}</h3><span aria-hidden="true" className="group-hover:translate-x-1 motion-reduce:transform-none">→</span></div>
            </Link>
          })}
        </div>
      </section>

      <section id="new-products" className="border-t border-stone-200 bg-white px-5 py-16 sm:px-8 md:py-24">
        <div className="mx-auto max-w-6xl space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-5"><div className="space-y-4"><h2 className="font-brand text-4xl sm:text-5xl">Sản phẩm mới</h2><p className="text-stone-600">Những lựa chọn vừa có mặt tại Aura &amp; Gem.</p></div><Link to="/shop" className="border-b border-stone-900 pb-2 text-sm font-medium">Xem tất cả sản phẩm</Link></div>
          <ProductList />
        </div>
      </section>
    </div>
  )
}
