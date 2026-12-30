// Embedded by build.mjs in the homepage only. Do not change the other pages' input handlers.
export default function bindPhotoSound({ play, context, remaining }) {
  // A single trusted click (including a tap) starts the existing flute.
  // Never create/resume audio in response to a hover or a scrolling gesture.
  const photos = [
    ".atelier .stage", ".atelier .picks img", ".at-kind img", ".at-art",
    ".at-story-photo", ".sample-art", ".at-process img", ".business-image",
    ".story-grid img", "#sheet-show .cs-visual"
  ].join(", ");
  const photoAt = target => target instanceof Element ? target.closest(photos) : null;
  let currentPhoto = null;
  let pendingNote;

  const leavePhoto = () => {
    window.clearTimeout(pendingNote);
    currentPhoto = null;
  };

  const playHoverNote = () => {
    if (currentPhoto?.matches(":hover") && !document.hidden && context()?.state === "running") {
      play();
    }
  };

  window.addEventListener("click", event => {
    if (!event.isTrusted || event.button !== 0 || document.hidden) return;
    leavePhoto();
    currentPhoto = photoAt(event.target);
    play();
  }, { capture: true, passive: true });

  // Track mouse movement, not layout changes below a stationary pointer.
  window.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || !event.isTrusted || !context()) return;
    const photo = photoAt(event.target);
    if (photo === currentPhoto) return;
    leavePhoto();
    currentPhoto = photo;
    if (!photo || event.buttons || document.hidden) return;

    // A fast arrival just after a click gets the next note only if it is still hovered.
    const wait = remaining();
    if (wait > 0) pendingNote = window.setTimeout(playHoverNote, Math.ceil(wait));
    else playHoverNote();
  }, { passive: true });
  window.addEventListener("pointerout", event => {
    if (currentPhoto && (!(event.relatedTarget instanceof Node) || !currentPhoto.contains(event.relatedTarget))) {
      leavePhoto();
    }
  }, { passive: true });

  window.addEventListener("blur", leavePhoto);
}
