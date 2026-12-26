// 🏷️ Habillage d'antenne par-dessus la scène : manche, paroles du présentateur, classement, volume.
export function creerInterface(boite, { esc, volume }) {
  const h = boite.querySelector('.px-hud'); h.innerHTML = '<div class="px-manche"></div><div class="px-sous"></div><div class="px-panneau"></div><button class="px-son" type="button"></button>';
  const q = (s) => h.querySelector(s), manche = q('.px-manche'), sous = q('.px-sous'), pan = q('.px-panneau'), son = q('.px-son'), html = (e, v) => { if (e._v !== v) { e._v = v; e.innerHTML = v; } };
  let reste = 0; const peindreSon = () => { const v = volume(); son.textContent = v === 0 ? '🔇' : v < 1 ? '🔉' : '🔊'; const t = v === 0 ? 'Son coupé' : v < 1 ? 'Son moyen' : 'Son fort'; son.title = t; son.setAttribute('aria-label', `${t} : changer le volume`); };
  son.addEventListener('click', () => { const v = volume(); volume(v === 1 ? 0.45 : v === 0 ? 1 : 0); peindreSon(); }); peindreSon();
  return {
    manche(v) { html(manche, v); manche.classList.toggle('on', !!v); },
    dire(texte, s) { html(sous, texte ? `<small>Gaspard</small><span>${texte}</span>` : ''); sous.classList.remove('on'); void sous.offsetWidth; sous.classList.toggle('on', !!texte); reste = s; },
    panneau(v) { html(pan, v || ''); pan.classList.toggle('on', !!v); h.classList.toggle('resultat', !!v); },
    maj(dt) { if (reste > 0) { reste -= dt; if (reste <= 0) sous.classList.remove('on'); } }, esc,
  };
}
