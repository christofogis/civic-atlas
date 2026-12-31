import { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useLocation, useNavigationType } from "react-router-dom";
import ReportError from "./ReportError.jsx";
// Every page can cite a source with <Ref id text>; the page puts <NotesList /> at its end.
import { NotesProvider } from "./Notes.jsx";
import ThemeSwitch from "./ThemeSwitch.jsx";
import SearchSuggest from "./SearchSuggest.jsx";
import { useLang } from "../lib/i18n.jsx";
import { useAccount } from "../lib/auth.js";
import { LEARN_TOPICS } from "../lib/learnTopics.js";
import { savedDistricts } from "../lib/savedDistricts.js";
import { LINK } from "../lib/linkText.js";

// Site header on every page: name, main sections, and a search box for members and bills.
const TITLES = {
  "/": ["What government just did and how your officials voted", "Qué acaba de hacer el gobierno y cómo votaron sus funcionarios"],
  "/congress": ["What Congress did", "Qué hizo el Congreso"], "/new-congress": ["The new Congress", "El nuevo Congreso"], "/missed-votes": ["Missed votes", "Votaciones no emitidas"], "/states": ["States", "Estados"], "/votes": ["Votes", "Votaciones"],
  "/search": ["Search", "Buscar"], "/members": ["Members of Congress", "Miembros del Congreso"],
  "/bills": ["Bills", "Proyectos de ley"], "/compare": ["Compare two members", "Comparar dos miembros"],
  "/week": ["This week in Congress", "Esta semana en el Congreso"], "/bill-of-the-week": ["This week's bill", "El proyecto de la semana"], "/glossary": ["Glossary", "Glosario"],
  "/quiz": ["Quiz", "Cuestionario"], "/topics": ["Topics", "Temas"], "/topic": ["Topic", "Tema"],
  "/issues": ["Issues you care about", "Los temas que le importan"],
  "/elections": ["2028 candidates", "Candidatos de 2028"], "/on-the-ballot": ["On the ballot", "En la boleta"], "/my-ballot": ["Your 2028 ballot", "Su boleta de 2028"], "/corrections": ["Corrections", "Correcciones"],
  "/nominations": ["Nominations", "Nominaciones"], "/trades": ["Stock trades", "Compraventa de acciones"], "/leadership": ["Congressional leadership", "Liderazgo del Congreso"], "/approval": ["Approval polls", "Encuestas de aprobación"], "/story": ["Look up a news story", "Buscar una noticia"],
  "/hearing": ["Hearing", "Audiencia"], "/hearings": ["Hearings and meetings", "Audiencias y reuniones"], "/map": ["Map", "Mapa"], "/electoral-college": ["The Electoral College", "El Colegio Electoral"],
  "/court": ["Supreme Court", "Corte Suprema"], "/government": ["Three branches of government", "Los tres poderes del gobierno"], "/constitution": ["The Constitution", "La Constitución"], "/who-does-what": ["Who does what", "Quién hace qué"], "/learn": ["Learn", "Aprender"],
  "/budget": ["Federal budget", "Presupuesto federal"], "/money": ["Campaign money", "Dinero de campaña"], "/measures": ["California ballot measures", "Medidas en la boleta de California"],
  "/officials": ["Elected officials", "Funcionarios electos"], "/local": ["Local officials", "Funcionarios locales"],
  "/state": ["State official", "Funcionario estatal"], "/committees": ["Committees", "Comités"],
  "/committee": ["Committee", "Comité"], "/member": ["Member of Congress", "Miembro del Congreso"],
  "/bill": ["Bill", "Proyecto de ley"], "/methods": ["How this site works", "Cómo funciona este sitio"],
  "/status": ["Site status", "Estado del sitio"], "/your-week": ["Your week", "Su semana"],
  "/first-time-voter": ["First time voting?", "¿Va a votar por primera vez?"],
  "/account": ["Your account", "Su cuenta"], "/unsubscribe": ["Unsubscribe", "Cancelar suscripción"],
};

// The menu (Dec 30, 2026, from an independent navigation review): five items named for what a reader wants,
// not for our datasets. "What's new" is the home page; the other four are groups. Pages about the site
// itself are in the footer. Every page keeps its address. The group holding the current page starts open.
const MENU_GROUPS = [
  { id: "yours", title: ["Your officials", "Sus funcionarios"], also: ["/state/", "/local/", "/officials"], sections: [
    { title: ["Yours", "Los suyos"], links: [
      ["/your-week", "Your week", "Su semana"], ["/my-government", "Everyone who represents you", "Todos los que le representan"], ["/map", "District map", "Mapa de distritos"]] },
    { title: ["State and local", "Estatal y local"], links: [
      ["/states", "By state", "Por estado"], ["/state/ca", "California", "California"], ["/state/ca/new-laws", "New California laws", "Nuevas leyes de California"],
      ["/local/ca-orange", "Orange County, CA (pilot)", "Condado de Orange, CA (piloto)"]] }] },
  { id: "records", title: ["Look it up", "Consultar"], also: ["/member/", "/bill/", "/vote/", "/committee/", "/hearing/", "/topic/", "/bill-of-the-week/", "/court/", "/money/", "/congress/"], sections: [
    { title: ["Decisions", "Decisiones"], links: [
      ["/week", "All updates", "Todas las novedades"], ["/bills", "Bills", "Proyectos de ley"], ["/votes", "Votes", "Votaciones"], ["/court", "Supreme Court rulings", "Fallos de la Corte Suprema"], ["/nominations", "Nominations", "Nominaciones"],
      ["/hearings", "Hearings", "Audiencias"], ["/topics", "Topics", "Temas"], ["/congress/119", "What the 119th Congress did", "Qué hizo el 119.º Congreso"]] },
    { title: ["People", "Personas"], links: [
      ["/members", "Members of Congress", "Miembros del Congreso"], ["/new-congress", "The new Congress", "El nuevo Congreso"], ["/leadership", "Leadership", "Liderazgo"], ["/committees", "Committees", "Comités"],
      ["/compare", "Compare two members", "Comparar dos miembros"], ["/missed-votes", "Missed votes", "Votaciones no emitidas"], ["/approval", "Approval polls", "Encuestas de aprobación"]] },
    { title: ["Money", "Dinero"], links: [
      ["/money", "Campaign money", "Dinero de campaña"], ["/trades", "Members' stock trades", "Compraventa de acciones"], ["/budget", "Federal budget", "Presupuesto federal"]] }] },
  { id: "elections", title: ["Elections", "Elecciones"], sections: [
    { links: [
      ["/my-ballot", "Your 2028 ballot", "Su boleta de 2028"], ["/first-time-voter", "First time voting?", "¿Primera vez que vota?"],
      ["/on-the-ballot", "Seats on the ballot", "Cargos en la boleta"], ["/elections", "2028 candidates", "Candidatos 2028"],
      ["/measures", "California measures", "Medidas de California"]] }] },
  { id: "learn", title: ["Learn", "Aprender"], also: ["/learn/"], sections: [
    { title: ["How it works", "Cómo funciona"], links: [
      ["/learn", "Start here", "Empiece aquí"], ["/who-does-what", "Who does what", "Quién hace qué"], ["/government", "Three branches", "Los tres poderes"],
      ["/constitution", "The Constitution", "La Constitución"], ["/electoral-college", "The Electoral College", "El Colegio Electoral"]] },
    { title: ["Tools", "Herramientas"], links: [
      ["/glossary", "Glossary", "Glosario"], ["/bill-of-the-week", "This week's bill", "El proyecto de la semana"], ["/issues", "Your issues", "Sus temas"], ["/quiz", "Quiz: do you vote like them?", "Cuestionario: ¿vota como ellos?"],
      ["/story", "Look up a news story", "Buscar una noticia"]] }] },
].map((g) => ({ ...g, links: g.sections.flatMap((x) => x.links) }));

// A group's links, under a short plain heading when the group has more than one section.
function MenuSections({ g, t }) {
  return g.sections.map((sec, i) => (
    <div key={i} className="menu-section">
      {sec.title && <p className="menu-subhead">{t(...sec.title)}</p>}
      {sec.links.map(([to, en, es]) => <NavLink key={to} to={to} end={to === "/money"}>{t(en, es)}</NavLink>)}
    </div>
  ));
}

// Site pages the search box can suggest by title: the menu's links, the three at its top, and the Learn explainers.
export const SITE_PAGES = [
  { to: "/", title: ["What's new", "Novedades"] },
  ...MENU_GROUPS.flatMap((g) => g.links.map(([to, en, es]) => ({ to, title: [en, es] }))),
  { to: "/money/compare", title: ["Compare a group with an employer or PAC", "Comparar un grupo con un empleador o PAC"] },
  { to: "/methods", title: ["How this site works", "Cómo funciona este sitio"] }, { to: "/corrections", title: ["Corrections", "Correcciones"] }, { to: "/status", title: ["Site status", "Estado del sitio"] },
  ...LEARN_TOPICS.map((x) => ({ to: `/learn/${x.slug}`, title: x.title })),
];

// The wide-screen menu: the same groups as the phone menu, one button each, opening a panel of links.
// Click, Enter or Space opens; arrows move between links; Escape closes and returns focus to the button.
function groupHoldsPath(g, pathname) {
  return [...g.links.map(([to]) => to), ...(g.also ?? [])].some((to) => pathname.startsWith(to));
}
function TopNav({ pathname, search }) {
  const { t } = useLang();
  const [open, setOpen] = useState(null);
  const root = useRef(null);
  const buttons = useRef({});
  useEffect(() => setOpen(null), [pathname, search]);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!root.current?.contains(e.target)) setOpen(null); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const focusLink = (id, which) => {
    const links = [...(root.current?.querySelectorAll(`#topnav-${id} a`) ?? [])];
    const i = which === "last" ? links.length - 1 : which;
    links[Math.max(0, Math.min(links.length - 1, i))]?.focus();
  };
  function onButtonKey(e, g) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(g.id);
      setTimeout(() => focusLink(g.id, 0), 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(g.id);
      setTimeout(() => focusLink(g.id, "last"), 0);
    } else if (e.key === "Escape" && open) setOpen(null);
  }
  function onPanelKey(e, g) {
    const links = [...e.currentTarget.querySelectorAll("a")];
    const i = links.indexOf(document.activeElement);
    const go = (n) => { e.preventDefault(); links[(n + links.length) % links.length]?.focus(); };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(links.length - 1);
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(null); buttons.current[g.id]?.focus(); }
    else if (e.key === "Tab") setOpen(null);
  }
  return (
    <nav className="top-nav" aria-label={t("Main", "Principal")} ref={root}>
      <NavLink to="/" end>{t("What's new", "Novedades")}</NavLink>
      {MENU_GROUPS.map((g) => {
        const isOpen = open === g.id;
        return (
          <div key={g.id} className="top-group">
            <button type="button" ref={(el) => { buttons.current[g.id] = el; }} className={`top-button${groupHoldsPath(g, pathname) ? " current" : ""}`}
              aria-expanded={isOpen} aria-controls={`topnav-${g.id}`} onClick={() => setOpen(isOpen ? null : g.id)} onKeyDown={(e) => onButtonKey(e, g)}>
              {t(...g.title)}
            </button>
            {isOpen && (
              <div id={`topnav-${g.id}`} className={`top-panel${g.sections.length > 1 ? " cols" : ""}${g.id === "learn" ? " right" : ""}`} onKeyDown={(e) => onPanelKey(e, g)}>
                <MenuSections g={g} t={t} />
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState("");
  const { lang, setLang, t } = useLang();
  // Accounts are optional; the link says "Sign in" until someone is signed in on this browser.
  const account = useAccount();
  // The address always says which language is showing (#14): Spanish pages carry ?lang=es, so a copied
  // or shared link opens in Spanish, and the language switch is a real link a search engine can follow.
  const withLang = (l) => {
    const sp = new URLSearchParams(location.search);
    if (l === "es") sp.set("lang", "es"); else sp.delete("lang");
    const q = sp.toString();
    return `${location.pathname}${q ? `?${q}` : ""}${location.hash}`;
  };
  useEffect(() => {
    const has = new URLSearchParams(location.search).get("lang");
    if ((lang === "es" && has !== "es") || (lang !== "es" && has)) navigate(withLang(lang), { replace: true });
  }, [lang, location.pathname, location.search]); // eslint-disable-line react-hooks/exhaustive-deps
  const accountLabel = account.status === "signedIn" ? t("Your account", "Su cuenta") : t("Sign in", "Iniciar sesión");
  // On phones the sections and search fold behind a Menu button; it closes on every page change.
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [location.pathname, location.search]);
  const menuRef = useRef(null);
  const menuButton = useRef(null);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => {
      if (e.type === "keydown" ? e.key === "Escape" : !menuRef.current?.contains(e.target) && !e.target.closest?.(".menu-button")) {
        // Escape from inside the menu: focus goes back to the Menu button instead of being lost.
        if (e.type === "keydown" && menuRef.current?.contains(document.activeElement)) menuButton.current?.focus();
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [menuOpen]);
  // After following a link to another page, start at the top with focus on the page content, so a
  // screen reader announces the new page and Tab continues from it (not from the old link's spot).
  // Back and Forward keep the browser's own scroll position; links to a #section keep theirs.
  const navType = useNavigationType();
  const firstPage = useRef(true);
  useEffect(() => {
    if (firstPage.current) { firstPage.current = false; return; }
    if (navType !== "PUSH" || location.hash) return;
    document.getElementById("main")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [location.pathname]);
  // A plain title for each section, so tabs, bookmarks and search results say where they lead.
  // Pages with a record (a member, a bill, a county) replace it with the record's name once loaded.
  useEffect(() => {
    const first = "/" + (location.pathname.split("/")[1] ?? "");
    const name = TITLES[first];
    document.title = name ? `${t(name[0], name[1])} · Civic Atlas` : "Civic Atlas";
  }, [location.pathname, lang]);

  function submit(e) {
    e.preventDefault();
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <>
      <a className="skip-link" href="#main">{t("Skip to content", "Ir al contenido")}</a>
      <header className="site">
        <div className="site-inner">
          {/* One menu on every screen size (a three-line button, like Wikipedia's), so the header
              stays quiet; the search box stays in the header on wider screens. */}
          <button type="button" ref={menuButton} className="menu-button" aria-expanded={menuOpen} aria-controls="site-menu"
            aria-label={menuOpen ? t("Close menu", "Cerrar menú") : t("Menu", "Menú")} onClick={() => setMenuOpen(!menuOpen)}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              {menuOpen ? <><line x1="5" y1="5" x2="15" y2="15" /><line x1="15" y1="5" x2="5" y2="15" /></>
                : <><line x1="3" y1="6" x2="17" y2="6" /><line x1="3" y1="10" x2="17" y2="10" /><line x1="3" y1="14" x2="17" y2="14" /></>}
            </svg>
          </button>
          <Link to="/" className="brand">Civic Atlas</Link>
          <TopNav pathname={location.pathname} search={location.search} />
          {location.pathname !== "/search" && (
            <form onSubmit={submit} role="search" className="site-search header-search">
              <SearchSuggest id="hs" value={q} onValueChange={setQ} pages={SITE_PAGES}
                ariaLabel={t("Search members and bills", "Buscar miembros y proyectos de ley")}
                placeholder={t("Search members, bills, topics", "Buscar miembros, proyectos, temas")} />
            </form>
          )}
          <div id="site-menu" className={`site-menu${menuOpen ? " open" : ""}`} ref={menuRef}>
          <nav aria-label={t("Main", "Principal")}>
            <NavLink to="/" end>{t("What's new", "Novedades")}</NavLink>
            {/* For a visitor who has already looked up an address on this device: their officials, one tap away. */}
            {savedDistricts() && <NavLink to={`/officials?${savedDistricts()}`}>{t(...LINK.officials)}</NavLink>}
            {MENU_GROUPS.map((g) => (
              <details key={g.id} className="menu-group" open={[...g.links.map(([to]) => to), ...(g.also ?? [])].some((to) => location.pathname.startsWith(to)) || undefined}>
                <summary>{t(...g.title)}</summary>
                <MenuSections g={g} t={t} />
              </details>
            ))}
            {account.status !== "off" && <div className="menu-account"><NavLink to="/account">{accountLabel}</NavLink></div>}
          </nav>
          {location.pathname !== "/search" && (
            <form onSubmit={submit} role="search" className="site-search menu-search">
              <SearchSuggest id="ms" value={q} onValueChange={setQ} pages={SITE_PAGES}
                ariaLabel={t("Search members and bills", "Buscar miembros y proyectos de ley")}
                placeholder={t("Search members, bills, topics", "Buscar miembros, proyectos, temas")} />
            </form>
          )}
          </div>
          {account.status !== "off" && <NavLink to="/account" className="account-link">{accountLabel}</NavLink>}
          {/* Search is one tap away on phones too; it was inside the menu. */}
          <Link to="/search" className="search-icon" aria-label={t("Search", "Buscar")}>
            <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="8.5" cy="8.5" r="5.5" /><line x1="12.8" y1="12.8" x2="17" y2="17" /></svg>
          </Link>
          <a className="link lang-switch" lang={lang === "es" ? "en" : "es"} hrefLang={lang === "es" ? "en" : "es"} href={withLang(lang === "es" ? "en" : "es")}
            onClick={(e) => { e.preventDefault(); const l = lang === "es" ? "en" : "es"; setLang(l); navigate(withLang(l), { replace: true }); }}>
            {lang === "es" ? "English" : "Español"}
          </a>
          <ThemeSwitch />
        </div>
      </header>
      <div id="main" tabIndex={-1}>
        <Suspense fallback={<main className="page"><p>{t("Loading…", "Cargando…")}</p></main>}>
          <NotesProvider key={location.pathname}>
            <Outlet />
          </NotesProvider>
        </Suspense>
      </div>
      <footer className="site-footer">
        {/* Moved from under the home address box (Chris, Dec 17, 2026): a footnote on every page. */}
        <p className="site-inner footer-trust">{t("No ads. Your address is never stored. Every fact links to its source.", "Sin anuncios. Su dirección nunca se guarda. Cada dato enlaza a su fuente.")}</p>
        <div className="site-inner">
          <Link to="/methods">{t("How this site works", "Cómo funciona este sitio")}</Link>
          <Link to="/corrections">{t("Corrections", "Correcciones")}</Link>
          <Link to="/status">{t("Site status", "Estado del sitio")}</Link>
          <ReportError />
        </div>
      </footer>
    </>
  );
}
