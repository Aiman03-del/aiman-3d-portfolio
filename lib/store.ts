// Mutable scroll progress shared between GSAP (DOM) and the R3F render loop.
// Kept outside React state so scrolling never triggers re-renders.
export const scrollStore = {
  progress: 0,
  ready: false,
};
