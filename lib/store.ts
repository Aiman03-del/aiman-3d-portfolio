// Mutable scroll progress shared between GSAP (DOM) and the R3F render loop.
// Kept outside React state so scrolling never triggers re-renders.
export const scrollStore = {
  progress: 0,
  ready: false,
  // Selected-work wall: which project poster the camera is visiting.
  // Arrows in the DOM set this; the camera rig glides to it.
  projectIndex: 0,
};
