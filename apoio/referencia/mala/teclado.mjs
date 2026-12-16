// O Safari já move a janela durante a abertura. Deixe a animação terminar
// e corrija só uma vez, sem reagir ao scroll que nós mesmos causamos.
export function acompanharBusca() {
  const root = document.documentElement, vv = window.visualViewport;
  let campo, ajuste, saida, limite;
  function limpar() {
    clearTimeout(ajuste);
    clearTimeout(saida);
    clearTimeout(limite);
    campo = null;
    root.removeAttribute("data-busca-mala");
  }
  function ajustar() {
    if (!campo || !campo.isConnected || campo !== document.activeElement) return;
    const r = campo.getBoundingClientRect();
    campo = null;
    const h = vv?.height || window.innerHeight;
    const topo = vv?.offsetTop || 0;
    if (!h || (r.top >= topo + 32 && r.bottom <= topo + h * .58)) return;
    const delta = Math.round(r.top - topo - Math.min(86, h * .22));
    if (Math.abs(delta) > 4) window.scrollBy({top:delta,behavior:"instant"});
  }
  function redimensionou() {
    if (!campo) return;
    clearTimeout(ajuste);
    ajuste = setTimeout(ajustar,145);
  }
  function iniciar(e) {
    if (!e.target.matches?.("input[data-peca]")) return;
    if (window.innerWidth > 820 && !window.matchMedia?.("(pointer: coarse)").matches) return;
    limpar();
    campo = e.target;
    root.setAttribute("data-busca-mala","");
    ajuste = setTimeout(ajustar,370);
    limite = setTimeout(ajustar,700);
  }
  function livre() {
    clearTimeout(ajuste);
    clearTimeout(limite);
    campo = null;
  }
  function sai(e) {
    if (!e.target.matches?.("input[data-peca]")) return;
    livre();
    // Evita mover o botão entre o toque e o clique.
    saida = setTimeout(limpar,380);
  }
  document.addEventListener("focusin",iniciar);
  document.addEventListener("focusout",sai);
  document.addEventListener("touchmove",livre,{passive:true});
  const janela = vv || window;
  janela.addEventListener("resize",redimensionou);
  return () => {
    limpar();
    document.removeEventListener("focusin",iniciar);
    document.removeEventListener("focusout",sai);
    document.removeEventListener("touchmove",livre);
    janela.removeEventListener("resize",redimensionou);
  };
}
