/** graspy's sign-in sky behind a page: a wave along the foot on a phone, a wide sky with soft shapes from lg. */
export function SkyGround() {
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 200"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 -z-10 h-24 w-full text-(--sky-wave) lg:hidden"
      >
        <path fill="currentColor" fillOpacity="0.6" d="M0 120C240 40 480 40 720 100s480 80 720-20v120H0z" />
      </svg>
      <img
        src="/brand/sign-in-landscape.webp"
        alt=""
        width={1600}
        height={1000}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-10 hidden size-full object-cover lg:block"
      />
    </>
  );
}
