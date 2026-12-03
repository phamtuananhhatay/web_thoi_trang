import { Link } from 'react-router'

export function FeatureStory({ image, alt, title, children, reverse = false }: {
  image: string; alt: string; title: string; children: string; reverse?: boolean
}) {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 sm:px-8 md:grid-cols-2 md:gap-20 md:py-20">
      <img src={image} alt={alt} loading="lazy" width={1120} height={1400}
        className={`aspect-[4/5] w-full object-cover ${reverse ? 'md:order-2' : ''}`} />
      <div className="space-y-6">
        <h2 className="font-brand text-4xl leading-relaxed sm:text-5xl">{title}</h2>
        <p className="max-w-md leading-8 text-stone-600">{children}</p>
        <Link to="/shop" className="inline-block border-b border-stone-900 pb-2 text-sm font-medium">Khám phá sản phẩm</Link>
      </div>
    </section>
  )
}
