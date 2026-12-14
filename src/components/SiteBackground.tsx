export function SiteBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#1B281E] dark:bg-[#09100C]"
    >
      <img
        src="/src/assets/images/village_agri_bg_1797255727920.jpg"
        alt=""
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center opacity-[0.72] dark:opacity-[0.38] brightness-[0.76] dark:brightness-[0.58] contrast-[1.08]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#1A291E]/28 via-[#1B2B1F]/18 to-[#121E15]/36 dark:from-[#08100B]/70 dark:via-[#0A130D]/62 dark:to-[#070D09]/80" />
    </div>
  );
}
