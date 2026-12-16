/** The photo at the top of a page. `slim` is for pages where people work, such as the cart. */
export const PageBanner = ({ title, image, position = 'center', flip = false, slim = false, children }) => (
  <div className="relative overflow-hidden bg-ink text-on-dark">
    <img src={`/images/site/${image}.webp`} alt="" className={`absolute inset-0 size-full object-cover ${flip ? '-scale-x-100' : ''}`} style={{ objectPosition: position }} />
    <div className="absolute inset-0 bg-linear-to-t from-ink/90 via-ink/50 to-transparent sm:hidden" />
    <div className="absolute inset-0 hidden bg-linear-to-r sm:block from-ink/95 via-ink/60 via-45% to-transparent to-80%" />
    <div className={`container-page relative flex flex-col justify-end ${slim ? 'min-h-44 py-8 lg:min-h-56' : 'min-h-80 py-12 lg:min-h-[30rem] lg:py-16'}`}>
      <h1 className={`${slim ? 'text-3xl' : 'text-4xl'} max-w-[14ch] text-on-dark`}>{title}</h1>
      {children && <p className="mt-3 max-w-lg text-lg text-on-dark/90">{children}</p>}
    </div>
  </div>
);
