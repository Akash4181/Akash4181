(() => {
  const year = document.getElementById('currentYear');
  if (year) year.textContent = String(new Date().getFullYear());

  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('a, button')) return;
    if (typeof navigator.vibrate === 'function') navigator.vibrate(10);
  });

  const revealElements = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    revealElements.forEach((element) => element.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver((entries, activeObserver) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        activeObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });

  revealElements.forEach((element) => observer.observe(element));
})();
