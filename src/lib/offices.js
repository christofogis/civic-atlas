// What each elected office does, in plain words, for the cards, page headers and /who-does-what.
// One entry per kind of office; every entry lists the primary sources its facts were checked
// against (scripts/probe/office_facts*.py printed the passages). Where a state's specifics weren't
// checked, only the generic wording is used: no numbers, no claims about how the office is filled.
// Each text is [English, Spanish]. Neutral verbs only; nothing about which office matters more.
//
// Fields: level, title, line (one sentence for a card), count, term, chosen, decides (the longer
// version in the (i) and the table; any may be missing when no checked source states it), sources.

import { memberPath, statePersonPath, supervisorAnchor, councilAnchor } from "./paths.js";
import { rolesCurrent } from "./local.js";

const src = (en, es, url) => ({ label: [en, es], url });

// Federal. The constitution text was checked against the National Archives transcript (the
// constitution.congress.gov pages refuse automated requests); the links go to Congress.gov's
// annotated text of the same article.
const ART1 = src("U.S. Constitution, Article I (Congress)", "Constitución de EE. UU., Artículo I (Congreso)", "https://constitution.congress.gov/constitution/article-1/");
const ART2 = src("U.S. Constitution, Article II (President)", "Constitución de EE. UU., Artículo II (Presidente)", "https://constitution.congress.gov/constitution/article-2/");
const AM17 = src("U.S. Constitution, 17th Amendment", "Constitución de EE. UU., Enmienda 17", "https://constitution.congress.gov/constitution/amendment-17/");
const AM22 = src("U.S. Constitution, 22nd Amendment", "Constitución de EE. UU., Enmienda 22", "https://constitution.congress.gov/constitution/amendment-22/");
const AM25 = src("U.S. Constitution, 25th Amendment", "Constitución de EE. UU., Enmienda 25", "https://constitution.congress.gov/constitution/amendment-25/");
const usc = (t, s, what, whatEs) => src(`${t} U.S.C. § ${s} (${what})`, `${t} U.S.C. § ${s} (${whatEs})`, `https://www.govinfo.gov/link/uscode/${t}/${s}?type=usc&year=mostrecent&link-type=html`);
const HOUSE_RULE3 = src("Rules of the House, Rule III, clause 3", "Reglamento de la Cámara, Regla III, cláusula 3", "https://www.govinfo.gov/content/pkg/HMAN-119/html/HMAN-119-pg404.htm");

// California. leginfo.legislature.ca.gov refuses automated requests, so the facts were checked
// against the Legislature's and the Secretary of State's own printings, which are linked.
const CA_ART4 = src("California Constitution, Article IV (Assembly Clerk's printing)", "Constitución de California, Artículo IV (edición del Secretario de la Asamblea)", "https://clerk.assembly.ca.gov/sites/clerk.assembly.ca.gov/files/ARTICLE_IV_Session_2017-18.pdf");
const CA_CLERK = src("Assembly Chief Clerk: Elected officials", "Secretario de la Asamblea: Funcionarios electos", "https://clerk.assembly.ca.gov/legislative-information/elected-officials");
const CA_EXEC = src("\"California's Legislature\" (Assembly Clerk), chapter on the executive branch", "\"California's Legislature\" (Secretario de la Asamblea), capítulo del poder ejecutivo", "https://clerk.assembly.ca.gov/sites/clerk.assembly.ca.gov/files/2117_Cal_Leg2016_Sec05_R4.pdf");
const sosQual = (file, en, es) => src(`Secretary of State: qualifications for ${en} (2026)`, `Secretaría de Estado: requisitos para ${es} (2026)`, `https://elections.cdn.sos.ca.gov/statewide-elections/2026-primary/qualifications-requirements/${file}`);
const CA_AG = src("Attorney General: About the office", "Fiscal General: Sobre la oficina", "https://oag.ca.gov/office");
const CA_BOE = src("Board of Equalization: About BOE", "Junta de Igualación: Sobre la BOE", "https://www.boe.ca.gov/info/about.htm");

// Orange County and Los Alamitos: each office's own website.
const OC_BOARD = src("Orange County Board of Supervisors: About the Board", "Junta de Supervisores del Condado de Orange: Sobre la Junta", "https://board.oc.gov/about-board");
const OC_ELECTED = src("County of Orange: Elected officials", "Condado de Orange: Funcionarios electos", "https://www.ocgov.com/residents/gov/elected");
const LOS_ALAMITOS = src("City of Los Alamitos: City Council", "Ciudad de Los Alamitos: Concejo Municipal", "https://cityoflosalamitos.org/165/City-Council");
const OC_CITIES = src("Orange County LAFCO: Cities", "LAFCO del Condado de Orange: Ciudades", "https://oclafco.org/agency-boundaries/cities/");

const T = (en, es) => [en, es];
const DECIDED_BY_STATE = T("Set by the state's constitution and laws", "Lo fijan la constitución y las leyes del estado");

export const OFFICES = {
  // ---- Federal ----
  president: {
    level: "federal", title: T("President", "Presidente(a)"),
    line: T("Heads the federal executive branch: carries out federal laws, signs or vetoes bills, and commands the armed forces.",
      "Dirige el poder ejecutivo federal: ejecuta las leyes federales, firma o veta proyectos de ley y dirige las fuerzas armadas."),
    count: T("1", "1"),
    term: T("4 years; no one may be elected more than twice", "4 años; nadie puede ser elegido más de dos veces"),
    chosen: T("Electors from each state, appointed as that state's legislature directs", "Electores de cada estado, designados según lo disponga la legislatura de ese estado"),
    decides: T("Signs or vetoes bills passed by Congress; nominates judges and senior officials, who take office with the Senate's consent; makes treaties with two-thirds of the Senate.",
      "Firma o veta los proyectos aprobados por el Congreso; nomina a jueces y altos funcionarios, que asumen con el consentimiento del Senado; celebra tratados con dos tercios del Senado."),
    sources: [ART2, ART1, AM22],
  },
  vice_president: {
    level: "federal", title: T("Vice President", "Vicepresidente(a)"),
    line: T("Presides over the Senate and votes there only to break a tie; becomes President if the office is vacant.",
      "Preside el Senado y solo vota allí para desempatar; asume la presidencia si el cargo queda vacante."),
    count: T("1", "1"),
    term: T("4 years, elected with the President", "4 años, elegido(a) junto con el Presidente"),
    chosen: T("Electors from each state, with the President", "Electores de cada estado, junto con el Presidente"),
    decides: T("Casts the deciding vote when the Senate is evenly divided.", "Emite el voto decisivo cuando el Senado está empatado."),
    sources: [ART1, ART2, AM25],
  },
  us_senator: {
    level: "federal", title: T("U.S. Senator", "Senador(a) de EE. UU."),
    line: T("One of two senators for the whole state. Votes on federal laws and on the President's nominees and treaties.",
      "Uno de los dos senadores de todo el estado. Vota las leyes federales y los nombramientos y tratados del Presidente."),
    count: T("100: two per state", "100: dos por estado"),
    term: T("6 years; about one-third of the seats are elected every 2 years", "6 años; cerca de un tercio de los escaños se elige cada 2 años"),
    chosen: T("Voters of the whole state", "Los votantes de todo el estado"),
    decides: T("Votes on bills; consents to or rejects the President's nominees; treaties need two-thirds; holds the trial when the House impeaches an official.",
      "Vota los proyectos de ley; aprueba o rechaza a los nominados del Presidente; los tratados necesitan dos tercios; juzga a un funcionario cuando la Cámara lo acusa."),
    sources: [ART1, AM17, ART2],
  },
  us_representative: {
    level: "federal", title: T("U.S. Representative", "Representante de EE. UU."),
    line: T("Represents one congressional district in the House. Votes on federal laws; bills to raise revenue start in the House.",
      "Representa a un distrito del Congreso en la Cámara. Vota las leyes federales; los proyectos para recaudar ingresos empiezan en la Cámara."),
    count: T("One per district; House seats are divided among the states by population, counted every 10 years", "Uno por distrito; los escaños se reparten entre los estados según su población, contada cada 10 años"),
    term: T("2 years", "2 años"),
    chosen: T("Voters of the district", "Los votantes del distrito"),
    decides: T("Votes on bills; bills to raise revenue start in the House; can impeach federal officials.",
      "Vota los proyectos de ley; los proyectos para recaudar ingresos empiezan en la Cámara; puede acusar (impeachment) a funcionarios federales."),
    sources: [ART1, usc("2", "2c", "one representative per district", "un representante por distrito")],
  },
  delegate: {
    level: "federal", title: T("Delegate to the House", "Delegado(a) en la Cámara"),
    line: T("Represents a territory or the District of Columbia in the House. Can debate and has the same powers as other members in committees, but does not vote in the full House.",
      "Representa a un territorio o al Distrito de Columbia en la Cámara. Puede debatir y tiene los mismos poderes que los demás miembros en los comités, pero no vota en el pleno de la Cámara."),
    count: T("5: D.C., Guam, the Virgin Islands, American Samoa and the Northern Mariana Islands", "5: D.C., Guam, las Islas Vírgenes, Samoa Americana y las Islas Marianas del Norte"),
    term: T("2 years (D.C., Guam, Virgin Islands, American Samoa)", "2 años (D.C., Guam, Islas Vírgenes, Samoa Americana)"),
    chosen: T("Voters of the territory or D.C.", "Los votantes del territorio o de D.C."),
    decides: T("Debates in the House and votes in committees and in the Committee of the Whole; the law calls the office a nonvoting delegate.",
      "Debate en la Cámara y vota en los comités y en el Comité Plenario; la ley llama al cargo delegado sin voto."),
    sources: [usc("2", "25a", "D.C. Delegate", "Delegado de D.C."), usc("48", "1712", "Guam and Virgin Islands", "Guam e Islas Vírgenes"), usc("48", "1732", "American Samoa", "Samoa Americana"), usc("48", "1751", "Northern Mariana Islands", "Islas Marianas del Norte"), HOUSE_RULE3],
  },
  resident_commissioner: {
    level: "federal", title: T("Resident Commissioner", "Comisionado(a) Residente"),
    line: T("Represents Puerto Rico in the House, with the same powers as other members in committees and in the Committee of the Whole.",
      "Representa a Puerto Rico en la Cámara, con los mismos poderes que los demás miembros en los comités y en el Comité Plenario."),
    count: T("1", "1"),
    term: T("4 years", "4 años"),
    chosen: T("Voters of Puerto Rico", "Los votantes de Puerto Rico"),
    sources: [usc("48", "891", "Resident Commissioner", "Comisionado Residente"), HOUSE_RULE3],
  },

  // ---- State: generic wording for every state; California's checked specifics under ca ----
  governor: {
    level: "state", title: T("Governor", "Gobernador(a)"),
    line: T("Heads the state's executive branch.", "Dirige el poder ejecutivo del estado."),
    count: T("1", "1"), term: DECIDED_BY_STATE, chosen: T("Voters statewide", "Los votantes de todo el estado"),
    ca: {
      line: T("Heads the state's executive branch; signs or vetoes bills and can reduce or remove spending items in a bill.",
        "Dirige el poder ejecutivo del estado; firma o veta proyectos de ley y puede reducir o eliminar partidas de gasto de un proyecto."),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      decides: T("Submits a proposed state budget to the Legislature each January; signs or vetoes bills; can reduce or eliminate items of appropriation; is commander in chief of the state's militia; nominates people to fill vacancies in other statewide offices, subject to confirmation by the Legislature.",
        "Presenta cada enero a la Legislatura una propuesta de presupuesto estatal; firma o veta proyectos de ley; puede reducir o eliminar partidas de gasto; es comandante en jefe de la milicia del estado; nomina a quienes llenan vacantes en otros cargos estatales, con la confirmación de la Legislatura."),
      sources: [CA_EXEC, CA_ART4, sosQual("2026-governor-lt-governor.pdf", "Governor and Lieutenant Governor", "Gobernador y Vicegobernador")],
    },
  },
  lt_governor: {
    level: "state", title: T("Lieutenant Governor", "Vicegobernador(a)"),
    line: T("Duties are set by the state's constitution.", "Sus funciones las fija la constitución del estado."),
    count: T("1", "1"), term: DECIDED_BY_STATE,
    ca: {
      line: T("Presides over the state Senate and votes only to break a tie; becomes governor if the office is vacant.",
        "Preside el Senado estatal y solo vota para desempatar; asume como gobernador(a) si el cargo queda vacante."),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      chosen: T("Voters statewide", "Los votantes de todo el estado"),
      decides: T("Casts the deciding vote in a tied Senate; acts as governor when the governor is absent from the state or unable to serve.",
        "Emite el voto decisivo cuando el Senado está empatado; actúa como gobernador(a) cuando el gobernador está fuera del estado o no puede ejercer."),
      sources: [CA_EXEC, sosQual("2026-governor-lt-governor.pdf", "Governor and Lieutenant Governor", "Gobernador y Vicegobernador")],
    },
  },
  attorney_general: {
    level: "state", title: T("Attorney General", "Fiscal General"),
    line: T("The state's chief legal officer. Duties are set by the state's constitution and laws.", "El principal funcionario jurídico del estado. Sus funciones las fijan la constitución y las leyes del estado."),
    term: DECIDED_BY_STATE,
    ca: {
      line: T("The state's chief law enforcement officer; sees that state laws are enforced uniformly across the state.",
        "El principal funcionario de aplicación de la ley del estado; vela por que las leyes estatales se cumplan por igual en todo el estado."),
      count: T("1", "1"),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      chosen: T("Voters statewide", "Los votantes de todo el estado"),
      decides: T("Supervises the district attorneys and sheriffs in matters of their duties; runs the state Department of Justice.",
        "Supervisa a los fiscales de distrito y alguaciles en lo relativo a sus funciones; dirige el Departamento de Justicia estatal."),
      sources: [CA_EXEC, CA_AG, sosQual("2026-attorney-general.pdf", "Attorney General", "Fiscal General")],
    },
  },
  secretary_of_state: {
    level: "state", title: T("Secretary of State", "Secretario(a) de Estado"),
    line: T("Duties are set by the state's constitution and laws.", "Sus funciones las fijan la constitución y las leyes del estado."),
    term: DECIDED_BY_STATE,
    ca: {
      line: T("The state's chief elections officer and keeper of the state archives.", "El principal funcionario electoral del estado y custodio de los archivos estatales."),
      count: T("1", "1"),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      chosen: T("Voters statewide", "Los votantes de todo el estado"),
      sources: [CA_EXEC, sosQual("2026-sos-controller-treasurer.pdf", "Secretary of State, Controller and Treasurer", "Secretario de Estado, Contralor y Tesorero")],
    },
  },
  treasurer: {
    level: "state", title: T("Treasurer", "Tesorero(a)"),
    line: T("Duties are set by the state's constitution and laws.", "Sus funciones las fijan la constitución y las leyes del estado."),
    term: DECIDED_BY_STATE,
    ca: {
      line: T("The state's banker: keeps the state's money, pays the Controller's warrants and sells the state's bonds.", "El banquero del estado: guarda el dinero del estado, paga las órdenes de pago del Contralor y vende los bonos del estado."),
      decides: T("Chairs the Pooled Money Investment Board, which invests idle state money.", "Preside la Junta de Inversión de Fondos Mancomunados, que invierte el dinero estatal no utilizado."),
      count: T("1", "1"),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      chosen: T("Voters statewide", "Los votantes de todo el estado"),
      sources: [CA_EXEC, sosQual("2026-sos-controller-treasurer.pdf", "Secretary of State, Controller and Treasurer", "Secretario de Estado, Contralor y Tesorero")],
    },
  },
  controller: {
    level: "state", title: T("Controller", "Contralor(a)"),
    line: T("Duties are set by the state's constitution and laws.", "Sus funciones las fijan la constitución y las leyes del estado."),
    term: DECIDED_BY_STATE,
    ca: {
      line: T("The state's chief fiscal officer: keeps the state's accounts and issues the warrants that pay money out of the State Treasury.",
        "El principal funcionario fiscal del estado: lleva las cuentas del estado y emite las órdenes de pago con las que sale dinero del Tesoro estatal."),
      decides: T("Audits the spending of state funds; is also a member of the Board of Equalization.", "Audita el gasto de los fondos estatales; además es miembro de la Junta de Igualación."),
      count: T("1", "1"),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      chosen: T("Voters statewide", "Los votantes de todo el estado"),
      sources: [CA_EXEC, CA_BOE, sosQual("2026-sos-controller-treasurer.pdf", "Secretary of State, Controller and Treasurer", "Secretario de Estado, Contralor y Tesorero")],
    },
  },
  insurance_commissioner: {
    level: "state", title: T("Insurance Commissioner", "Comisionado(a) de Seguros"),
    line: T("Duties are set by the state's laws.", "Sus funciones las fijan las leyes del estado."),
    term: DECIDED_BY_STATE,
    ca: {
      line: T("Regulates the business of insurance in California and runs the Department of Insurance.", "Regula el negocio de los seguros en California y dirige el Departamento de Seguros."),
      count: T("1", "1"),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      chosen: T("Voters statewide", "Los votantes de todo el estado"),
      decides: T("No one may sell a class of insurance in the state without the commissioner's certificate.", "Nadie puede vender un tipo de seguro en el estado sin el certificado del comisionado."),
      sources: [CA_EXEC, sosQual("2026-insurance-commissioner.pdf", "Insurance Commissioner", "Comisionado de Seguros")],
    },
  },
  superintendent: {
    level: "state", title: T("Superintendent of Public Instruction", "Superintendente de Instrucción Pública"),
    line: T("Duties are set by the state's laws.", "Sus funciones las fijan las leyes del estado."),
    term: DECIDED_BY_STATE,
    ca: {
      line: T("A nonpartisan office. Heads the state Department of Education and carries out the State Board of Education's policies.",
        "Un cargo no partidista. Dirige el Departamento de Educación estatal y ejecuta las políticas de la Junta Estatal de Educación."),
      count: T("1", "1"),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      chosen: T("Voters statewide, on a nonpartisan ballot", "Los votantes de todo el estado, en una boleta no partidista"),
      sources: [CA_EXEC, sosQual("2026-spi.pdf", "Superintendent of Public Instruction", "Superintendente de Instrucción Pública")],
    },
  },
  boe_member: {
    level: "state", title: T("Board of Equalization member", "Miembro de la Junta de Igualación"),
    line: T("Duties are set by the state's laws.", "Sus funciones las fijan las leyes del estado."),
    term: DECIDED_BY_STATE,
    ca: {
      line: T("One of five members of the Board of Equalization, which oversees the property tax system and sets the taxable value of utility and railroad property.",
        "Uno de los cinco miembros de la Junta de Igualación, que supervisa el sistema del impuesto a la propiedad y fija el valor gravable de la propiedad de servicios públicos y ferrocarriles."),
      count: T("4 elected by district, plus the Controller", "4 elegidos por distrito, más el Contralor"),
      term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
      chosen: T("Voters of one of four districts", "Los votantes de uno de cuatro distritos"),
      decides: T("Oversees how the 58 county assessors assess property; administers the alcoholic beverage tax and the tax on insurers.",
        "Supervisa cómo tasan la propiedad los 58 tasadores de condado; administra el impuesto a las bebidas alcohólicas y el impuesto a las aseguradoras."),
      sources: [CA_BOE, CA_EXEC, sosQual("2026-board-of-equalization.pdf", "Board of Equalization", "la Junta de Igualación")],
    },
  },
  state_senator: {
    level: "state", title: T("State senator", "Senador(a) estatal"),
    line: T("Represents one district in the state senate. Votes on state laws.", "Representa a un distrito en el senado estatal. Vota las leyes estatales."),
    count: DECIDED_BY_STATE, term: DECIDED_BY_STATE, chosen: T("Voters of the district", "Los votantes del distrito"),
    decides: T("Votes on state laws.", "Vota las leyes estatales."),
    ca: {
      line: T("Represents one of 40 districts in the California State Senate. Votes on state laws, including the budget.",
        "Representa a uno de los 40 distritos en el Senado de California. Vota las leyes estatales, incluido el presupuesto."),
      count: T("40", "40"),
      term: T("4 years (20 seats are elected every 2 years); a lifetime limit of 12 years in the Legislature (Proposition 28, 2012)",
        "4 años (20 escaños se eligen cada 2 años); un límite de por vida de 12 años en la Legislatura (Proposición 28, 2012)"),
      decides: T("Votes on bills, including the budget bill that follows the governor's proposed budget.", "Vota los proyectos de ley, incluido el proyecto de presupuesto que sigue a la propuesta del gobernador."),
      sources: [CA_ART4, CA_CLERK, sosQual("2026-state-senate.pdf", "State Senator", "Senador Estatal")],
    },
  },
  state_rep: {
    level: "state", title: T("State representative", "Representante estatal"),
    line: T("Represents one district in the state's lower chamber. Votes on state laws.", "Representa a un distrito en la cámara baja del estado. Vota las leyes estatales."),
    count: DECIDED_BY_STATE, term: DECIDED_BY_STATE, chosen: T("Voters of the district", "Los votantes del distrito"),
    decides: T("Votes on state laws.", "Vota las leyes estatales."),
    ca: {
      title: T("Assembly member", "Asambleísta"),
      line: T("Represents one of 80 districts in the California State Assembly. Votes on state laws, including the budget.",
        "Representa a uno de los 80 distritos en la Asamblea de California. Vota las leyes estatales, incluido el presupuesto."),
      count: T("80", "80"),
      term: T("2 years; a lifetime limit of 12 years in the Legislature (Proposition 28, 2012)", "2 años; un límite de por vida de 12 años en la Legislatura (Proposición 28, 2012)"),
      decides: T("Votes on bills, including the budget bill that follows the governor's proposed budget.", "Vota los proyectos de ley, incluido el proyecto de presupuesto que sigue a la propuesta del gobernador."),
      sources: [CA_ART4, CA_CLERK, sosQual("2026-state-assembly.pdf", "Member of the Assembly", "Miembro de la Asamblea")],
    },
  },
  state_legislator: {
    level: "state", title: T("State legislator", "Legislador(a) estatal"),
    line: T("Represents one district in the legislature. Votes on laws.", "Representa a un distrito en la legislatura. Vota las leyes."),
    count: DECIDED_BY_STATE, term: DECIDED_BY_STATE, chosen: T("Voters of the district", "Los votantes del distrito"),
  },

  // ---- County (Orange County, the only county covered) ----
  supervisor: {
    level: "county", title: T("County supervisor", "Supervisor(a) del condado"),
    line: T("One of five members of the Board of Supervisors, which oversees county government: it approves the county budget and contracts and adopts county ordinances.",
      "Uno de los cinco miembros de la Junta de Supervisores, que supervisa el gobierno del condado: aprueba el presupuesto y los contratos del condado y adopta sus ordenanzas."),
    count: T("5, one per district", "5, uno por distrito"),
    term: T("4 years; up to two terms", "4 años; hasta dos períodos"),
    chosen: T("Voters of the supervisorial district", "Los votantes del distrito de supervisor"),
    decides: T("Sets county policy; approves the annual budget and contracts; holds public hearings on land use; appoints the County Executive Officer and County Counsel. Each year the Board elects its chair and vice chair.",
      "Fija la política del condado; aprueba el presupuesto anual y los contratos; celebra audiencias públicas sobre el uso del suelo; nombra al Director Ejecutivo y al Abogado del Condado. Cada año la Junta elige a su presidente y vicepresidente."),
    sources: [OC_BOARD],
  },
  sheriff_coroner: {
    level: "county", title: T("Sheriff-Coroner", "Alguacil-Médico(a) Forense"),
    line: T("Runs the Sheriff's Department: patrol, the county jails, investigations, coroner services and emergency management.",
      "Dirige el Departamento del Alguacil: patrullaje, las cárceles del condado, investigaciones, servicios forenses y gestión de emergencias."),
    count: T("1", "1"), chosen: T("Voters countywide", "Los votantes de todo el condado"),
    sources: [src("Orange County Sheriff's Department: About", "Departamento del Alguacil del Condado de Orange: Acerca de", "https://www.ocsheriff.gov/about-ocsd"), OC_ELECTED],
  },
  district_attorney: {
    level: "county", title: T("District Attorney-Public Administrator", "Fiscal de Distrito-Administrador(a) Público(a)"),
    line: T("Prosecutes crimes in Orange County. The office is also the county's Public Administrator.",
      "Procesa los delitos en el Condado de Orange. La oficina también es el Administrador Público del condado."),
    count: T("1", "1"), chosen: T("Voters countywide", "Los votantes de todo el condado"),
    sources: [src("Orange County District Attorney", "Fiscal de Distrito del Condado de Orange", "https://orangecountyda.org/"), OC_ELECTED],
  },
  assessor: {
    level: "county", title: T("Assessor", "Tasador(a)"),
    line: T("Sets the assessed value of property for property taxes and handles exemptions such as the homeowners' exemption.",
      "Fija el valor tasado de la propiedad para el impuesto a la propiedad y tramita exenciones como la del propietario de vivienda."),
    count: T("1", "1"), chosen: T("Voters countywide", "Los votantes de todo el condado"),
    sources: [src("Orange County Assessor", "Tasador del Condado de Orange", "https://www.ocassessor.gov/"), OC_ELECTED],
  },
  auditor_controller: {
    level: "county", title: T("Auditor-Controller", "Auditor(a)-Contralor(a)"),
    line: T("Keeps the county's accounts: pays county claims, publishes its financial reports, audits county operations and accounts for property taxes.",
      "Lleva las cuentas del condado: paga sus reclamaciones, publica sus informes financieros, audita sus operaciones y contabiliza el impuesto a la propiedad."),
    count: T("1", "1"), chosen: T("Voters countywide", "Los votantes de todo el condado"),
    sources: [src("Orange County Auditor-Controller", "Auditor-Contralor del Condado de Orange", "https://ac.ocgov.com/"), OC_ELECTED],
  },
  clerk_recorder: {
    level: "county", title: T("Clerk-Recorder", "Secretario(a)-Registrador(a)"),
    line: T("Records property documents; issues marriage licenses; keeps birth, death and marriage records; files fictitious business names.",
      "Registra documentos de propiedad; expide licencias de matrimonio; guarda actas de nacimiento, defunción y matrimonio; registra nombres comerciales ficticios."),
    count: T("1", "1"), chosen: T("Voters countywide", "Los votantes de todo el condado"),
    sources: [src("Orange County Clerk-Recorder", "Secretario-Registrador del Condado de Orange", "https://www.ocrecorder.com/"), OC_ELECTED],
  },
  treasurer_tax_collector: {
    level: "county", title: T("Treasurer-Tax Collector", "Tesorero(a)-Recaudador(a) de Impuestos"),
    line: T("Collects property taxes and manages the county's investment pool.", "Recauda el impuesto a la propiedad y administra el fondo de inversión del condado."),
    count: T("1", "1"), chosen: T("Voters countywide", "Los votantes de todo el condado"),
    sources: [src("Orange County Treasurer-Tax Collector", "Tesorero-Recaudador del Condado de Orange", "https://www.octreasurer.gov/"), OC_ELECTED],
  },

  // ---- City ----
  council: {
    level: "city", title: T("City council member", "Miembro del concejo municipal"),
    line: T("A member of the city council, the city's legislative body.", "Miembro del concejo municipal, el órgano legislativo de la ciudad."),
    chosen: T("City voters, citywide or by district", "Los votantes de la ciudad, en toda la ciudad o por distrito"),
    sources: [OC_CITIES],
    cities: {
      "los-alamitos": {
        line: T("One of five members of the City Council, the city's legislative body; each is elected by one district.",
          "Uno de los cinco miembros del Concejo Municipal, el órgano legislativo de la ciudad; cada uno se elige por un distrito."),
        count: T("5, one per district", "5, uno por distrito"),
        term: T("4 years, staggered; up to three terms in a row", "4 años, escalonados; hasta tres períodos seguidos"),
        chosen: T("Voters of the council district", "Los votantes del distrito del concejo"),
        decides: T("Each December, at its first regular meeting, the council elects one of its members as mayor.",
          "Cada diciembre, en su primera reunión ordinaria, el concejo elige a uno de sus miembros como alcalde(sa)."),
        sources: [LOS_ALAMITOS],
      },
    },
  },
};

// The office of an official as it comes from the lookup (a federal member, a state role, a
// California statewide office from ca-statewide.json, a Board of Equalization seat, or a county or
// city office), as a key of OFFICES; null when there's no entry for it.
const TERRITORY_DELEGATES = new Set(["DC", "GU", "VI", "AS", "MP"]);
const STATE_TYPES = {
  upper: "state_senator", lower: "state_rep", legislature: "state_legislator",
  governor: "governor", lt_governor: "lt_governor", "attorney general": "attorney_general",
  "secretary of state": "secretary_of_state", treasurer: "treasurer",
};
export function officeKey(o) {
  if (!o) return null;
  if (o.type === "prez") return "president";
  if (o.type === "viceprez") return "vice_president";
  if (o.chamber === "senate") return "us_senator";
  if (o.chamber === "house") return o.state === "PR" ? "resident_commissioner" : TERRITORY_DELEGATES.has(o.state) ? "delegate" : "us_representative";
  if (o.boe) return "boe_member";
  if (o.supervisor) return "supervisor";
  if (o.council) return "council";
  if (o.type && STATE_TYPES[o.type]) return STATE_TYPES[o.type];
  if (o.office && OFFICES[o.office]) return o.office;
  return null;
}

// An entry with the specifics checked for this state (California) or city (Los Alamitos) laid
// over the generic wording. Generic state entries cite the state's own legislature website.
export function officeInfo(key, { state, city } = {}) {
  const base = OFFICES[key];
  if (!base) return null;
  const { ca, cities, ...rest } = base;
  let e = { key, ...rest };
  if (state === "CA" && ca) e = { ...e, ...ca };
  else if (base.level === "state") {
    const leg = legislatureSite(state);
    e = { ...e, sources: leg ? [leg] : [], generic: true };
  }
  if (city && cities?.[city]) e = { ...e, ...cities[city] };
  else if (base.level === "city") e = { ...e, generic: true };
  return e;
}

export const officeFor = (o, place) => officeInfo(officeKey(o), place);

// Each state's official legislature website (checked to answer, Nov 2026; a few refuse automated
// requests but are the legislatures' own domains). New York's two chambers keep separate sites.
export const LEGISLATURES = {
  AL: "https://alison.legislature.state.al.us/", AK: "https://akleg.gov/", AZ: "https://www.azleg.gov/",
  AR: "https://www.arkleg.state.ar.us/", CA: "https://www.legislature.ca.gov/", CO: "https://leg.colorado.gov/",
  CT: "https://www.cga.ct.gov/", DE: "https://legis.delaware.gov/", FL: "https://www.leg.state.fl.us/",
  GA: "https://www.legis.ga.gov/", HI: "https://www.capitol.hawaii.gov/", ID: "https://legislature.idaho.gov/",
  IL: "https://www.ilga.gov/", IN: "https://iga.in.gov/", IA: "https://www.legis.iowa.gov/",
  KS: "https://www.kslegislature.gov/", KY: "https://legislature.ky.gov/", LA: "https://legis.la.gov/",
  ME: "https://legislature.maine.gov/", MD: "https://mgaleg.maryland.gov/", MA: "https://malegislature.gov/",
  MI: "https://www.legislature.mi.gov/", MN: "https://www.leg.mn.gov/", MS: "https://www.legislature.ms.gov/",
  MO: "https://www.moga.mo.gov/", MT: "https://www.legmt.gov/", NE: "https://nebraskalegislature.gov/",
  NV: "https://www.leg.state.nv.us/", NH: "https://gc.nh.gov/", NJ: "https://www.njleg.state.nj.us/",
  NM: "https://www.nmlegis.gov/", NY: "https://nyassembly.gov/", NC: "https://www.ncleg.gov/",
  ND: "https://ndlegis.gov/", OH: "https://www.legislature.ohio.gov/", OK: "https://www.oklegislature.gov/",
  OR: "https://www.oregonlegislature.gov/", PA: "https://www.palegis.us/", RI: "https://www.rilegislature.gov/",
  SC: "https://www.scstatehouse.gov/", SD: "https://sdlegislature.gov/", TN: "https://www.capitol.tn.gov/",
  TX: "https://capitol.texas.gov/", UT: "https://le.utah.gov/", VT: "https://legislature.vermont.gov/",
  VA: "https://vga.virginia.gov/", WA: "https://leg.wa.gov/", WV: "https://www.wvlegislature.gov/",
  WI: "https://legis.wisconsin.gov/", WY: "https://www.wyoleg.gov/", DC: "https://dccouncil.gov/",
};
const NY_SENATE = "https://www.nysenate.gov/";
export function legislatureSite(state) {
  const url = LEGISLATURES[state];
  if (!url) return null;
  if (state === "DC") return src("Council of the District of Columbia", "Concejo del Distrito de Columbia", url);
  return src(`The state legislature's website (${state}): the state constitution and laws`, `Sitio web de la legislatura estatal (${state}): la constitución y las leyes del estado`, url);
}
export const legislatureLinks = (state) => (state === "NY"
  ? [src("New York State Senate", "Senado del Estado de Nueva York", NY_SENATE), src("New York State Assembly", "Asamblea del Estado de Nueva York", LEGISLATURES.NY)]
  : [legislatureSite(state)].filter(Boolean));

// The rows of /who-does-what, by level. Other states get the federal rows and generic state rows.
export const LEVEL_ROWS = {
  federal: ["president", "vice_president", "us_senator", "us_representative"],
  stateCA: ["governor", "lt_governor", "attorney_general", "secretary_of_state", "controller", "treasurer", "insurance_commissioner", "superintendent", "boe_member", "state_senator", "state_rep"],
  stateGeneric: ["governor", "lt_governor", "attorney_general", "state_senator", "state_rep"],
  county: ["supervisor", "sheriff_coroner", "district_attorney", "assessor", "auditor_controller", "clerk_recorder", "treasurer_tax_collector"],
  city: ["council"],
};

// The visitor's officials, by office key, from a lookup result and the county file. Seats shown as
// updating on the cards (a new term began, results being certified) are left out here too.
export function officialsByOffice(result, local, today = new Date().toISOString().slice(0, 10)) {
  const out = {};
  const add = (key, item) => { if (key) (out[key] ??= []).push(item); };
  for (const o of result?.officials ?? []) {
    if (o.seat_status === "pending_update") continue;
    add(officeKey(o), { key: o.bioguide_id, name: o.name, party: o.party, federal: true, to: memberPath(o.bioguide_id) });
  }
  for (const o of result?.state_officials ?? []) {
    if (o.updating) continue;
    add(officeKey(o), { key: o.id, name: o.name, party: o.party, ...(o.id ? { to: statePersonPath(o.id) } : {}) });
  }
  if (local && result?.local?.covered) {
    const sup = local.supervisors?.find((s) => s.district === result.local.supervisor_district);
    if (sup && !(sup.term_end && sup.term_end < today)) add("supervisor", { key: `sup-${sup.district}`, name: sup.name, to: `/local/${result.local.id}#${supervisorAnchor(sup.district)}` });
    for (const o of local.officers ?? []) add(officeKey({ office: o.office }), { key: o.office, name: o.name });
    const city = result.local.city && local.cities?.find((c) => c.id === result.local.city.id);
    const m = city?.members.find((x) => x.district === result.local.city.council_district);
    if (m && !(m.on_ballot && m.seat_change_by && m.seat_change_by < today)) add("council", { key: `cc-${m.district}`, name: m.name, to: `/local/${result.local.id}#${councilAnchor(city.id, m.district)}` });
    // Mayor: the council member the city lists as mayor, while the city's roles are current.
    const mayor = city && rolesCurrent(city) && city.members.find((x) => x.role === "mayor");
    if (mayor) add("mayor", { key: `mayor-${city.id}`, name: mayor.name, to: `/local/${result.local.id}#${councilAnchor(city.id, mayor.district)}` });
  }
  return out;
}

// Offices that are the same for every address: the President, Vice President, the heads of the
// executive departments (public/data/federal-executive.json, from whitehouse.gov) and the Supreme
// Court (public/data/justices.json, from supremecourt.gov). Justices: the Chief Justice, then by
// date seated, as the Court lists them.
export function nationalOfficials(exec, justices, justicePath, keyOf) {
  const out = {};
  const adm = exec?.sources?.administration, cab = exec?.sources?.cabinet;
  if (exec?.president) out.president = [{ key: "president", name: exec.president.name, party: exec.president.party, href: adm }];
  if (exec?.vice_president) out.vice_president = [{ key: "vp", name: exec.vice_president.name, party: exec.vice_president.party, href: adm }];
  if (exec?.department_heads?.length) out.cabinet = exec.department_heads.map((d) => ({ key: d.title, name: d.name, role: d.title, href: cab }));
  const js = [...(justices?.justices ?? [])].sort((a, b) => (a.title === "chief" ? -1 : b.title === "chief" ? 1 : a.seated.localeCompare(b.seated)));
  if (js.length) out.scotus = js.map((j) => ({ key: keyOf(j), name: j.name, role: j.title === "chief" ? "Chief Justice" : null, to: justicePath(keyOf(j)) }));
  return out;
}
