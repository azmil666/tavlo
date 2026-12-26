export function HeroLandscape() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#2E8FE8] select-none"
      aria-hidden="true"
    >
      <picture className="block h-full w-full">
        <source media="(max-width: 639px)" srcSet="/images/hero-workspace-mobile.webp" />
        <img
          src="/images/hero-workspace.webp"
          alt=""
          width={1344}
          height={756}
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover object-[72%_center] sm:object-center"
        />
      </picture>

      {/* Subtle directional scrim for crisp white headline legibility without dulling the sunlit scene */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(95deg, rgba(13, 62, 122, 0.52) 0%, rgba(13, 62, 122, 0.22) 45%, rgba(13, 62, 122, 0.0) 75%)',
        }}
      />

      {/* Soft sunlit transition into the daylight canvas below */}
      <div
        className="absolute inset-x-0 bottom-0 h-20"
        style={{
          background: 'linear-gradient(180deg, rgba(247, 248, 245, 0) 0%, #f7f8f5 100%)',
        }}
      />
    </div>
  );
}
