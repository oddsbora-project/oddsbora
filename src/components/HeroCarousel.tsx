import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

// Both slides are 5:4 artwork (1536 x 1229). The slide area uses that same ratio, so its height always
// follows its width and the picture fills it exactly: no letterboxing, no empty bands above or below.
const SLIDES = [
  {
    image: '/hero/oddsbora-hero-1.jpg',
    tag: 'Model Probability',
    title: 'Transparent Estimates',
    subtitle: 'Built on real historical and form data.',
    description: 'A transparent estimate built from real historical and form data across football, netball, boxing, basketball, and more. See where the model and the market disagree, and by how much.',
    glowClass: 'hero-glow-green',
  },
  {
    image: '/hero/oddsbora-hero-2.jpg',
    tag: 'Sports Intelligence for Africa',
    title: 'Clearer Probabilities',
    subtitle: 'Honest risk, for the leagues you follow.',
    description: 'Built specifically for the leagues and sports Kenya follows most. We provide clearer probabilities and honest risk assessments, empowering you to see the game from a completely different, data-driven perspective.',
    glowClass: 'hero-glow-amber',
  },
]

export default function HeroCarousel() {
  const [currentSlide, setCurrentSlide] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % SLIDES.length)
    }, 8000)
    return () => clearInterval(timer)
  }, [])

  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % SLIDES.length)
  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)

  const currentData = SLIDES[currentSlide]

  return (
    <div className="flex flex-col gap-5 w-full max-w-2xl mx-auto fade-up">

      {/* Slides: the box takes the artwork's own 5:4 shape, so there is no fixed height to leave black bars */}
      <div className={`relative w-full overflow-hidden rounded-[20px] bg-navy-950 shadow-xl ${currentData.glowClass} transition-all duration-500`} style={{ aspectRatio: '1536 / 1229' }}>
        {SLIDES.map((slide, index) => (
          <img
            key={slide.image}
            src={slide.image}
            alt={slide.title}
            width={1536}
            height={1229}
            loading={index === 0 ? 'eager' : 'lazy'}
            decoding="async"
            className={`absolute inset-0 block h-full w-full object-cover object-center transition-opacity duration-700 ease-out ${
              index === currentSlide ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}

        {/* Controls sit together in the empty bottom-centre of both slides, clear of the artwork's text */}
        <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/35 px-2 py-1.5 backdrop-blur-md">
          <button
            onClick={prevSlide}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/90 transition hover:bg-white/20"
            aria-label="Previous slide"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-1.5">
            {SLIDES.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentSlide(index)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  index === currentSlide ? 'w-5 bg-signal-green' : 'w-2 bg-white/60 hover:bg-white/90'
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
          <button
            onClick={nextSlide}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white/90 transition hover:bg-white/20"
            aria-label="Next slide"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Rich Description Section */}
      <div className="bg-white rounded-2xl border border-black/10 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col gap-4">

          <div className="flex items-center gap-3">
            <span className="text-signal-green text-xs font-mono uppercase tracking-widest bg-signal-green/10 px-3 py-1 rounded-full border border-signal-green/20">
              {currentData.tag}
            </span>
            <span className="text-slate-400 text-xs hidden sm:block">
              {currentSlide + 1} / {SLIDES.length}
            </span>
          </div>

          <h3 className="text-2xl sm:text-3xl font-display font-bold text-navy-950 leading-tight">
            {currentData.title}
          </h3>

          <p className="text-lg text-slate-600 font-medium">
            {currentData.subtitle}
          </p>

          <p className="text-slate-500 leading-relaxed text-sm sm:text-base max-w-3xl">
            {currentData.description}
          </p>

          <div className="mt-2">
            <a
              href="/how-it-works"
              className="inline-flex items-center gap-2 text-sm font-semibold text-signal-green hover:text-signal-green/80 transition"
            >
              Learn more about our methodology <ChevronRight size={16} />
            </a>
          </div>
        </div>
      </div>

    </div>
  )
}
