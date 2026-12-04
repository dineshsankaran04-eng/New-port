/* the logo. Hover and keyboard focus are handled in CSS (logo.css).
   A click or tap opens the tear (.open) and Dinesh says something (.talk);
   after a short pause the speech tag is swallowed back (.bye) and the tear closes. */
{
  const logo = document.querySelector('.logo.peek');
  let talkTimer = 0,
    closeTimer = 0;
  if (logo)
    logo.addEventListener('click', () => {
      clearTimeout(talkTimer);
      clearTimeout(closeTimer);
      logo.classList.remove('bye');
      logo.classList.add('open', 'talk');
      talkTimer = setTimeout(() => {
        logo.classList.remove('talk');
        logo.classList.add('bye');
      }, 3400);
      closeTimer = setTimeout(() => logo.classList.remove('bye', 'open'), 3800);
    });
}
