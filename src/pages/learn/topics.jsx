import { Link } from "react-router-dom";
import { useLang } from "../../lib/i18n.jsx";
import { clockText } from "../../lib/etClock.js";
import { date, partyName } from "../../lib/format.js";
import { Explain } from "../../components/Explain.jsx";
import { PartyBadge } from "../../components/PartyTag.jsx";
import LevelsDiagram from "../../components/LevelsDiagram.jsx";
import { PollBlock } from "../../components/Polls.jsx";
import { RULES } from "../../../lib/learnExamples.js";
import { generalElectionDate, nextElectionYear } from "../../../lib/upForElection.js";
import { CA, Src, useJson, Live, Example, Pending, Deeper, BillLink, VoteBlock } from "./parts.jsx";
import { billName } from "../../../lib/billTitles.js";
import LookupInline from "../../components/LookupInline.jsx";

// The Learn explainers. Each: a short plain-language explanation (about one phone screen), then
// "See it live" with real records picked by the fixed rules in lib/learnExamples.js, then "Go
// deeper". Facts link to primary sources; nothing here judges a party, an official or a bill.
// Where a rule differs from state to state, the text says so. `ex` is /data/learn-examples.json
// (null while loading, false if it failed).

const todayLocal = () => new Date().toLocaleDateString("en-CA");

// 1. Who represents you
function WhoRepresentsYou() {
  const { t } = useLang();
  return (
    <>
      <p>{t("Every address in the United States is governed at more than one level at once. Each level has its own elected officials and decides different things.",
        "Cada dirección en Estados Unidos está gobernada a la vez por más de un nivel. Cada nivel tiene sus propios funcionarios electos y decide cosas distintas.")}</p>
      <ul className="learn-points">
        <li>{t("Federal: the President, two U.S. senators for your state and one U.S. representative for your district. They make national laws, such as on taxes, defense and immigration.",
          "Federal: el Presidente, dos senadores de EE. UU. por su estado y un representante de EE. UU. por su distrito. Hacen las leyes nacionales, por ejemplo sobre impuestos, defensa e inmigración.")}{" "}
          (<Src href={`${CA}/article-1/section-2/`}>{t("Constitution, Art. I", "Constitución, Art. I")}</Src>)</li>
        <li>{t("State: a governor and a state legislature. States run elections, schools, state courts, highways and much of criminal law.",
          "Estatal: un gobernador y una legislatura estatal. Los estados organizan las elecciones, las escuelas, los tribunales estatales, las carreteras y gran parte del derecho penal.")}{" "}
          (<Src href={`${CA}/amendment-10/`}>{t("10th Amendment", "Enmienda 10")}</Src>)</li>
        <li>{t("County: a board (in California, a Board of Supervisors) and officers such as the sheriff and district attorney.",
          "Condado: una junta (en California, la Junta de Supervisores) y funcionarios como el alguacil (sheriff) y el fiscal de distrito.")}</li>
        <li>{t("City: a city council, and in many cities a mayor. Areas outside any city (unincorporated) are governed by the county instead.",
          "Ciudad: un concejo municipal y, en muchas ciudades, un alcalde. Las zonas fuera de una ciudad (no incorporadas) las gobierna el condado.")}</li>
      </ul>
      <p>{t("The same title can mean different jobs. A U.S. senator votes on federal laws in Washington; a state senator votes on state laws in your state capitol. How many officials each state, county and city has, and for how long, is set by its own constitution or charter.",
        "El mismo título puede ser trabajos distintos. Un senador de EE. UU. vota leyes federales en Washington; un senador estatal vota leyes estatales en la capital de su estado. Cuántos funcionarios tiene cada estado, condado y ciudad, y por cuánto tiempo, lo fija su propia constitución o carta orgánica.")}</p>
      <Live>
        <LevelsDiagram />
        <LookupInline open id="levels-address" />
        <p className="fine">{t("Your lookup shows your own officials at every level we cover: Congress and state officials everywhere, and county and city officials in Orange County, California.",
          "Su búsqueda muestra a sus propios funcionarios en cada nivel que cubrimos: el Congreso y los funcionarios estatales en todas partes, y los del condado y la ciudad en el Condado de Orange, California.")}</p>
      </Live>
      <Deeper>
        <li><Link to="/who-does-what">{t("Who does what: every office compared, with sources", "Quién hace qué: todos los cargos comparados, con fuentes")}</Link></li>
        <li><Link to="/government">{t("The three branches of the federal government", "Los tres poderes del gobierno federal")}</Link></li>
        <li><Link to="/officials">{t("Elected officials", "Funcionarios electos")}</Link></li>
        <li><Src href="https://www.usa.gov/agency-index">{t("Federal departments and agencies (USA.gov)", "Departamentos y agencias federales (USA.gov)")}</Src></li>
      </Deeper>
    </>
  );
}

// 2. Congress day to day
function CongressDayToDay({ ex }) {
  const { t } = useLang();
  const m = ex?.meeting;
  return (
    <>
      <p>{t("Congress has two chambers: the House of Representatives (435 voting members, elected every two years) and the Senate (100 members, two per state, elected for six-year terms). Most of the work happens in three places.",
        "El Congreso tiene dos cámaras: la Cámara de Representantes (435 miembros con voto, elegidos cada dos años) y el Senado (100 miembros, dos por estado, elegidos por seis años). La mayor parte del trabajo ocurre en tres lugares.")}{" "}
        (<Src href={`${CA}/article-1/section-2/`}>{t("Art. I, Sec. 2", "Art. I, Secc. 2")}</Src>, <Src href={`${CA}/article-1/section-3/`}>{t("Sec. 3", "Secc. 3")}</Src>)</p>
      <ul className="learn-points">
        <li><strong>{t("Committees. ", "Comités. ")}</strong>{t("Each chamber splits its work among committees by subject, such as agriculture or armed services. A new bill is sent to one or more of them. Committees hold hearings, where they question witnesses, and ",
          "Cada cámara reparte su trabajo entre comités por tema, como agricultura o servicios armados. Un proyecto nuevo se envía a uno o más de ellos. Los comités celebran audiencias, donde interrogan a testigos, y ")}
          <Explain id="markup">{t("markups", "sesiones de enmiendas")}</Explain>{t(", where they change a bill's text and vote on whether to send it to the full chamber.", ", donde cambian el texto de un proyecto y votan si lo envían al pleno.")}</li>
        <li><strong>{t("The floor. ", "El pleno. ")}</strong>{t("The full chamber debates and votes. In the House, the majority party's leaders set the schedule, and a special resolution called a ",
          "Toda la cámara debate y vota. En la Cámara, los líderes del partido de la mayoría fijan el calendario, y una resolución especial llamada ")}
          <Explain id="rule">{t("rule", "regla")}</Explain>{t(" usually sets how long a bill is debated. In the Senate, the majority leader schedules business, and much of it moves by unanimous consent: an agreement no senator objects to.",
            " suele fijar cuánto se debate un proyecto. En el Senado, el líder de la mayoría programa los asuntos, y muchos avanzan por consentimiento unánime: un acuerdo al que ningún senador se opone.")}</li>
        <li><strong>{t("Votes. ", "Votaciones. ")}</strong>{t("Some votes record each member's position by name; others don't. ", "Algunas votaciones registran por nombre la posición de cada miembro; otras no. ")}
          <Link to="/learn/how-to-read-a-vote">{t("How to read a vote", "Cómo leer una votación")}</Link></li>
      </ul>
      <p>{t("The Senate also confirms the President's nominees, such as judges and cabinet members, and approves treaties.", "El Senado además confirma a los nominados del Presidente, como jueces y miembros del gabinete, y aprueba los tratados.")}{" "}
        (<Src href={`${CA}/article-2/section-2/`}>{t("Art. II, Sec. 2", "Art. II, Secc. 2")}</Src>)</p>
      <Live>
        <Example title={t("The most recent committee meeting", "La reunión de comité más reciente")} rule={RULES.meeting}>
          {ex == null || ex === false ? <Pending data={ex} /> : !m ? <p className="empty">{t("No committee meetings in our records yet.", "Todavía no hay reuniones de comité en nuestros registros.")}</p> : (
            <>
              <p><strong>{m.chamber === "house" ? t("House", "Cámara") : m.chamber === "senate" ? t("Senate", "Senado") : t("Joint", "Conjunta")}</strong>, {date(m.meeting_at)}{m.meeting_type && <> · <span lang="en">{m.meeting_type}</span></>}</p>
              <p className="learn-clamp" lang="en">{m.title}</p>
              <p><Link to={`/hearing/${m.event_id}`}>{t("Meeting details", "Detalles de la reunión")}</Link>
                {(m.committee_ids ?? []).map((id) => <span key={id}> · <Link to={`/committee/${id}`}>{t("The committee's page", "La página del comité")}</Link></span>)}
                {m.source_url && <> · <Src href={m.source_url}>Congress.gov</Src></>}</p>
            </>
          )}
        </Example>
        <Example title={t("What's scheduled this week", "Lo programado esta semana")}>
          <p><Link to="/week">{t("This week in Congress: floor schedule, committee meetings and recorded votes", "Esta semana en el Congreso: calendario del pleno, reuniones de comité y votaciones registradas")}</Link></p>
        </Example>
        <Example title={t("How the public rates Congress", "Cómo califica el público al Congreso")}>
          <PollBlock official="congress" none={t("No qualifying public poll of Congress's approval in the last 12 months.", "No hay ninguna encuesta pública que cumpla la regla sobre la aprobación del Congreso en los últimos 12 meses.")} />
        </Example>
      </Live>
      <Deeper>
        <li><Link to="/committees">{t("Every committee and who serves on it", "Todos los comités y sus miembros")}</Link></li>
        <li><Src href="https://www.house.gov/the-house-explained">{t("The House Explained (house.gov)", "The House Explained (house.gov, en inglés)")}</Src></li>
        <li><Src href="https://www.senate.gov/committees/hearings_meetings.htm">{t("Senate committee hearings and meetings (senate.gov)", "Audiencias y reuniones de comités del Senado (senate.gov, en inglés)")}</Src></li>
        <li><Src href="https://www.congress.gov/help/legislative-glossary">{t("Congress.gov legislative glossary", "Glosario legislativo de Congress.gov (en inglés)")}</Src></li>
      </Deeper>
    </>
  );
}

// 3. How a bill becomes law
function BillBecomesLaw({ ex }) {
  const { t } = useLang();
  const weekly = useJson("/data/weekly-bill.json");
  const pick = weekly?.picks?.[0]?.pick?.bill;
  return (
    <>
      <p>{t("A bill is a proposed law. Any member of Congress can introduce one in their own chamber. To become law, it goes through these steps:",
        "Un proyecto de ley es una ley propuesta. Cualquier miembro del Congreso puede presentar uno en su propia cámara. Para convertirse en ley, pasa por estos pasos:")}</p>
      <ol className="learn-steps">
        <li>{t("Introduced, and sent to a committee.", "Se presenta y se envía a un comité.")}</li>
        <li>{t("The committee may hold hearings, change it, and vote to send (\"report\") it to the full chamber. Most bills never leave committee.",
          "El comité puede celebrar audiencias, cambiarlo y votar si lo envía (\"informa\") al pleno. La mayoría de los proyectos nunca sale del comité.")}</li>
        <li>{t("The full chamber debates and passes it.", "El pleno lo debate y lo aprueba.")}</li>
        <li>{t("The other chamber passes the exact same text. If the two versions differ, they must settle on one.", "La otra cámara aprueba exactamente el mismo texto. Si las dos versiones difieren, deben ponerse de acuerdo en una.")}</li>
        <li>{t("It goes to the President, who can sign it or veto it. If the President does neither for 10 days (not counting Sundays) while Congress is in session, it becomes law without a signature.",
          "Va al Presidente, que puede firmarlo o vetarlo. Si el Presidente no hace ninguna de las dos cosas en 10 días (sin contar los domingos) mientras el Congreso está en sesión, se convierte en ley sin firma.")}</li>
        <li>{t("Congress can override a veto with a two-thirds vote in both chambers.", "El Congreso puede anular un veto con dos tercios de los votos en ambas cámaras.")}</li>
      </ol>
      <p className="fine">{t("Source: ", "Fuente: ")}<Src href={`${CA}/article-1/section-7/`}>{t("Constitution, Article I, Section 7", "Constitución, Artículo I, Sección 7")}</Src>.</p>
      <p>{t("Each Congress lasts two years. A bill that hasn't become law when its Congress ends has to be introduced again and start over. ",
        "Cada Congreso dura dos años. Un proyecto que no se ha convertido en ley cuando termina su Congreso tiene que presentarse de nuevo y empezar otra vez. ")}
        <Explain id="bill-types">{t("H.R., S. and resolutions", "H.R., S. y resoluciones")}</Explain></p>
      <Live>
        <Example title={t("This week's bill", "El proyecto de la semana")} rule={RULES.weekly}>
          {weekly == null ? <Pending data={null} /> : !pick ? <p className="empty">{t("No bill of the week yet.", "Todavía no hay proyecto de la semana.")}</p> : (
            <p><BillLink b={{ ...pick, title: billName(pick) }} /><br />
              <Link to={`/bill-of-the-week/${pick.congress}/${pick.bill_type}/${pick.number}`}>{t("Its story, step by step", "Su historia, paso a paso")}</Link></p>
          )}
        </Example>
        {ex == null || ex === false ? <Pending data={ex} /> : (
          <>
            <Example title={t("The most recent bill that became law", "El proyecto más reciente que se convirtió en ley")} rule={RULES.law}>
              {ex.law ? <p><BillLink b={ex.law} /><br /><span className="fine-plain">{t(`${ex.law.law_number}, ${date(ex.law.became_law_date)}`, `${ex.law.law_number}, ${date(ex.law.became_law_date)}`)}</span></p>
                : <p className="empty">{t("No laws in our records yet.", "Todavía no hay leyes en nuestros registros.")}</p>}
            </Example>
            <Example title={t("Passed one chamber, then stopped", "Aprobado en una cámara y luego detenido")} rule={RULES.stalled}>
              {ex.stalled ? (
                <p><BillLink b={ex.stalled} /><br />
                  <span className="fine-plain">{ex.stalled.passed_chamber === "house"
                    ? t(`Passed the House ${date(ex.stalled.passed_date)}. Latest action (${date(ex.stalled.latest_action_date)}): `, `Aprobado en la Cámara el ${date(ex.stalled.passed_date)}. Última acción (${date(ex.stalled.latest_action_date)}): `)
                    : t(`Passed the Senate ${date(ex.stalled.passed_date)}. Latest action (${date(ex.stalled.latest_action_date)}): `, `Aprobado en el Senado el ${date(ex.stalled.passed_date)}. Última acción (${date(ex.stalled.latest_action_date)}): `)}
                    <span lang="en">{ex.stalled.latest_action_text}</span></span></p>
              ) : <p className="empty">{t("No bill in our records matches this rule.", "Ningún proyecto en nuestros registros cumple esta regla.")}</p>}
            </Example>
          </>
        )}
        <p className="fine">{t("Each bill page shows where it stands, step by step, under \"Where it stands\".", "La página de cada proyecto muestra en qué etapa está, paso a paso, en \"En qué etapa está\".")}</p>
      </Live>
      <Deeper>
        <li><Link to="/bills">{t("Search all bills since 2023", "Buscar todos los proyectos desde 2023")}</Link></li>
        <li><Link to="/methods#bill-stage">{t("How this site determines a bill's stage", "Cómo este sitio determina la etapa de un proyecto")}</Link></li>
        <li><Src href="https://www.usa.gov/how-laws-are-made">{t("How laws are made (USA.gov)", "Cómo se hacen las leyes (USA.gov)")}</Src></li>
        <li><Src href="https://www.house.gov/the-house-explained/the-legislative-process">{t("The legislative process (house.gov)", "El proceso legislativo (house.gov, en inglés)")}</Src></li>
      </Deeper>
    </>
  );
}

// 4. How to read a vote
function ReadingAVote({ ex }) {
  const { t } = useLang();
  const v = ex?.votes ?? {};
  return (
    <>
      <p>{t("Congress decides things in two main ways. In a voice vote, members call out \"aye\" or \"no\" together and the presiding officer judges which side is louder; no one's vote is written down. In a ",
        "El Congreso decide de dos formas principales. En una votación a viva voz, los miembros dicen \"sí\" o \"no\" juntos y quien preside juzga qué lado se oye más; no queda escrito el voto de nadie. En una ")}
        <Explain id="roll-call">{t("roll-call vote", "votación nominal")}</Explain>
        {t(", each member's Yea or Nay is recorded by name. The Constitution lets one-fifth of the members present demand a recorded vote.",
          ", se registra por nombre el Yea (sí) o Nay (no) de cada miembro. La Constitución permite que una quinta parte de los presentes exija una votación registrada.")}{" "}
        (<Src href={`${CA}/article-1/section-5/`}>{t("Art. I, Sec. 5", "Art. I, Secc. 5")}</Src>)</p>
      <p>{t("How many votes are needed depends on the question:", "Cuántos votos se necesitan depende del asunto:")}</p>
      <ul className="learn-points">
        <li><strong>{t("Simple majority", "Mayoría simple")}</strong>{t(": more Yeas than Nays among those voting. Most votes, including passing a bill. In the Senate, the Vice President breaks a tie.", ": más votos Yea que Nay entre quienes votan. La mayoría de las votaciones, incluida la aprobación de un proyecto. En el Senado, el Vicepresidente desempata.")}</li>
        <li><strong><Explain id="suspension">{t("Suspension of the rules", "Suspensión de las reglas")}</Explain></strong>{t(" (House): two-thirds of those voting, in exchange for short debate and no amendments.", " (Cámara): dos tercios de quienes votan, a cambio de un debate corto y sin enmiendas.")}</li>
        <li><strong><Explain id="cloture">{t("Cloture", "Cloture")}</Explain></strong>{t(" (Senate): to end debate on most bills, three-fifths of all senators, usually 60. Without it, a bill can be held up by a ", " (Senado): para terminar el debate de la mayoría de los proyectos, tres quintos de todos los senadores, normalmente 60. Sin eso, un proyecto puede quedar detenido por un ")}
          <Explain id="filibuster">{t("filibuster", "filibusterismo")}</Explain>{t(". Under Senate precedents, cloture on nominations needs a simple majority.", ". Según los precedentes del Senado, el cloture sobre nominaciones requiere mayoría simple.")}</li>
        <li><strong><Explain id="veto">{t("Veto override", "Anulación del veto")}</Explain></strong>{t(": two-thirds of those voting, in both chambers.", ": dos tercios de quienes votan, en ambas cámaras.")}</li>
      </ul>
      <p>{t("Not every roll call is on a bill itself. Many decide how a bill is handled: whether to end debate, set terms for debate, or send it back to committee. Our vote tables label each kind and say what a Yea meant.",
        "No toda votación nominal es sobre un proyecto en sí. Muchas deciden cómo se trata: si terminar el debate, fijar las condiciones del debate o devolverlo al comité. Nuestras tablas de votaciones indican el tipo y qué significaba un Yea.")}</p>
      <p className="fine">{t("Sources: ", "Fuentes: ")}<Src href={`${CA}/article-1/section-7/`}>{t("Constitution, Art. I, Sec. 7", "Constitución, Art. I, Secc. 7")}</Src>; <Src href="https://www.senate.gov/about/powers-procedures/filibusters-cloture/overview.htm">{t("Filibuster and cloture (senate.gov)", "Filibusterismo y cloture (senate.gov, en inglés)")}</Src>; <Src href="https://www.house.gov/the-house-explained/the-legislative-process/house-floor">{t("The House floor (house.gov)", "El pleno de la Cámara (house.gov, en inglés)")}</Src>.</p>
      <Live>
        {ex == null || ex === false ? <Pending data={ex} /> : (
          <>
            <Example title={t("A simple-majority passage vote", "Una aprobación por mayoría simple")} rule={RULES.vote}><VoteBlock v={v.majority_passage} /></Example>
            <Example title={t("A two-thirds suspension vote (House)", "Una votación de suspensión por dos tercios (Cámara)")} rule={RULES.vote}><VoteBlock v={v.suspension} /></Example>
            <Example title={t("A 60-vote cloture vote (Senate)", "Una votación de cloture de 60 votos (Senado)")} rule={RULES.vote}><VoteBlock v={v.cloture} /></Example>
            <Example title={t("A confirmation vote (Senate)", "Una votación de confirmación (Senado)")} rule={RULES.vote}><VoteBlock v={v.confirmation} /></Example>
            <Example title={t("A veto override vote", "Una votación para anular un veto")} rule={RULES.vote}><VoteBlock v={v.veto_override} /></Example>
            <Example title={t("Passed the House without a roll call", "Aprobado en la Cámara sin votación nominal")} rule={RULES.voice}>
              {ex.voice ? <p><BillLink b={ex.voice} /><br /><span className="fine-plain">{t(`Passed the House ${date(ex.voice.passed_house_date)}, by voice vote or unanimous consent: no member's position is on record.`, `Aprobado en la Cámara el ${date(ex.voice.passed_house_date)}, a viva voz o por consentimiento unánime: no hay registro de la posición de ningún miembro.`)}</span></p>
                : <p className="empty">{t("No bill in our records matches this rule.", "Ningún proyecto en nuestros registros cumple esta regla.")}</p>}
            </Example>
          </>
        )}
      </Live>
      <Deeper>
        <li><Link to="/week">{t("This week's recorded votes", "Las votaciones registradas de esta semana")}</Link></li>
        <li><Link to="/methods#vote-types">{t("How this site labels each kind of vote", "Cómo este sitio clasifica cada tipo de votación")}</Link></li>
        <li><Link to="/glossary">{t("Glossary of voting terms", "Glosario de términos de votación")}</Link></li>
        <li><Src href="https://www.senate.gov/legislative/glossary/glossary.htm">{t("Senate glossary (senate.gov)", "Glosario del Senado (senate.gov, en inglés)")}</Src></li>
      </Deeper>
    </>
  );
}

// 5. Parties and leadership
function PartiesLeadership({ ex }) {
  const { t } = useLang();
  const leaders = ex?.leaders ?? [];
  return (
    <>
      <p>{t("Members of each party in each chamber meet as a group (a caucus or conference) and choose their own leaders. The party with more seats in a chamber is the majority; its leaders decide what comes to the floor and when.",
        "Los miembros de cada partido en cada cámara se reúnen como grupo (un caucus o conferencia) y eligen a sus propios líderes. El partido con más escaños en una cámara es la mayoría; sus líderes deciden qué llega al pleno y cuándo.")}</p>
      <ul className="learn-points">
        <li><strong>{t("Speaker of the House", "Presidente de la Cámara (Speaker)")}</strong>{t(": elected by the whole House, and named in the Constitution. Presides over the House and is usually the majority party's leader.", ": lo elige toda la Cámara y lo nombra la Constitución. Preside la Cámara y suele ser el líder del partido de la mayoría.")}{" "}(<Src href={`${CA}/article-1/section-2/`}>{t("Art. I, Sec. 2", "Art. I, Secc. 2")}</Src>)</li>
        <li><strong>{t("President of the Senate", "Presidente del Senado")}</strong>{t(": the Vice President, who votes only to break a tie. The president pro tempore presides when the Vice President is away.", ": el Vicepresidente, que solo vota para desempatar. El presidente pro tempore preside cuando el Vicepresidente no está.")}{" "}(<Src href={`${CA}/article-1/section-3/`}>{t("Art. I, Sec. 3", "Art. I, Secc. 3")}</Src>)</li>
        <li><strong>{t("Majority and minority leaders", "Líderes de la mayoría y de la minoría")}</strong>{t(": each party's chief spokesperson and strategist on the floor. In the Senate, the majority leader schedules the chamber's business.", ": el principal portavoz y estratega de cada partido en el pleno. En el Senado, el líder de la mayoría programa los asuntos de la cámara.")}</li>
        <li><strong>{t("Whips", "Whips (coordinadores)")}</strong>{t(": count how their party's members plan to vote and ask them to be present for votes.", ": cuentan cómo piensan votar los miembros de su partido y les piden estar presentes en las votaciones.")}</li>
        <li><strong>{t("Committee chairs", "Presidentes de comité")}</strong>{t(" come from the majority party; the top minority-party member is the ranking member.", " son del partido de la mayoría; el miembro de mayor rango del partido de la minoría es el ranking member.")}</li>
      </ul>
      <p>{t("Party is shown on this site as a letter: D Democrat, R Republican, I Independent. Independents often join one party's caucus to get committee seats.",
        "El partido se muestra en este sitio con una letra: D demócrata, R republicano, I independiente. Los independientes a menudo se unen al caucus de un partido para obtener puestos en comités.")}</p>
      <Live>
        <Example title={t("Who holds the leadership posts today", "Quién ocupa hoy los cargos de liderazgo")} rule={RULES.leaders}>
          {ex == null || ex === false ? <Pending data={ex} /> : leaders.length === 0 ? <p className="empty">{t("No leadership posts on record yet for this Congress.", "Todavía no hay cargos de liderazgo registrados para este Congreso.")}</p> : (
            <ul className="plain learn-leaders">
              {leaders.map((l) => (
                <li key={`${l.title}-${l.bioguide_id}`}><span lang="en">{l.title}</span>: <Link to={`/member/${l.bioguide_id}`}>{l.name ?? l.bioguide_id}</Link>{l.party && <> <PartyBadge party={l.party} /> <span className="visually-hidden">{partyName(l.party)}</span></>}</li>
              ))}
            </ul>
          )}
        </Example>
      </Live>
      <Deeper>
        <li><Link to="/leadership">{t("Every leadership post, Speaker elections, committee chairs and ranking members", "Todos los cargos de liderazgo, elecciones del Speaker, presidentes de comité y ranking members")}</Link></li>
        <li><Src href="https://www.house.gov/leadership">{t("House leadership (house.gov)", "Liderazgo de la Cámara (house.gov, en inglés)")}</Src></li>
        <li><Src href="https://www.senate.gov/senators/leadership.htm">{t("Senate leadership (senate.gov)", "Liderazgo del Senado (senate.gov, en inglés)")}</Src></li>
      </Deeper>
    </>
  );
}

// 6. Budget and spending
function BudgetSpending() {
  const { t } = useLang();
  const budget = useJson("/data/budget.json");
  const cur = budget?.current;
  const B = (n) => `$${(n / 1e9).toLocaleString(t("en-US", "es-US"), { maximumFractionDigits: 0 })} ${t("billion", "mil millones")}`;
  return (
    <>
      <p>{t("The Constitution says no money can be spent from the Treasury unless a law allows it. Those laws are called ", "La Constitución dice que no se puede gastar dinero del Tesoro si una ley no lo permite. Esas leyes se llaman ")}
        <Explain id="appropriations">{t("appropriations", "asignaciones")}</Explain>.{" "}(<Src href={`${CA}/article-1/section-9/`}>{t("Art. I, Sec. 9", "Art. I, Secc. 9")}</Src>)</p>
      <ul className="learn-points">
        <li>{t("The federal fiscal year runs from October 1 to September 30. Each year the President sends Congress a budget request, and Congress writes regular appropriations bills that fund agencies for the year.",
          "El año fiscal federal va del 1 de octubre al 30 de septiembre. Cada año el Presidente envía al Congreso una solicitud de presupuesto, y el Congreso redacta proyectos de asignaciones que financian a las agencias durante el año.")}</li>
        <li>{t("If those bills aren't enacted by October 1, Congress can pass a ", "Si esos proyectos no se aprueban antes del 1 de octubre, el Congreso puede aprobar una ")}<Explain id="continuing-resolution">{t("continuing resolution", "resolución de continuidad")}</Explain>{t(" to keep funding going for a set time.", " para mantener el financiamiento por un tiempo fijo.")}</li>
        <li>{t("If neither is in place, agencies without funding must stop work that the law doesn't allow to continue: a shutdown. Programs funded by permanent law, such as Social Security benefits, keep paying.",
          "Si no hay ninguna de las dos, las agencias sin fondos deben detener el trabajo que la ley no permite continuar: un cierre del gobierno. Los programas financiados por ley permanente, como los beneficios del Seguro Social, siguen pagando.")}</li>
        <li>{t("When spending is more than revenue, the Treasury borrows. The debt limit is a cap, set by law, on how much it can borrow in total. Raising or suspending it takes a new law. It does not authorize new spending; it allows paying for spending already approved.",
          "Cuando el gasto supera los ingresos, el Tesoro pide prestado. El límite de la deuda es un tope, fijado por ley, de cuánto puede pedir prestado en total. Subirlo o suspenderlo requiere una nueva ley. No autoriza gasto nuevo; permite pagar el gasto ya aprobado.")}{" "}
          (<Src href="https://home.treasury.gov/policy-issues/financial-markets-financial-institutions-and-fiscal-service/debt-limit">{t("Treasury", "Tesoro")}</Src>)</li>
      </ul>
      <Live>
        <Example title={t("This fiscal year so far", "Este año fiscal hasta ahora")} rule={[`The latest month the Treasury has reported.`, `El último mes que ha informado el Tesoro.`]}>
          {budget == null ? <Pending data={null} /> : !cur ? <p className="empty">{t("The budget figures didn't load.", "Las cifras del presupuesto no se cargaron.")}</p> : (
            <p>{t(`Fiscal year ${cur.fiscal_year}, through ${date(cur.record_date)}: ${B(cur.receipts_total)} came in, ${B(cur.outlays_total)} went out.`,
              `Año fiscal ${cur.fiscal_year}, hasta el ${date(cur.record_date)}: entraron ${B(cur.receipts_total)} y salieron ${B(cur.outlays_total)}.`)}{" "}
              <Src href={budget.sources?.mts ?? "https://fiscaldata.treasury.gov/"}>{t("Monthly Treasury Statement", "Estado Mensual del Tesoro")}</Src></p>
          )}
          <p><Link to="/budget">{t("The federal budget: where the money comes from and goes, year by year", "El presupuesto federal: de dónde viene el dinero y a dónde va, año por año")}</Link></p>
        </Example>
      </Live>
      <Deeper>
        <li><Link to="/search?q=appropriations">{t("Appropriations bills in Congress", "Proyectos de asignaciones en el Congreso")}</Link></li>
        <li><Link to="/glossary">{t("Glossary: appropriations, rescission, reconciliation", "Glosario: asignaciones, rescisión, conciliación")}</Link></li>
        <li><Src href="https://fiscaldata.treasury.gov/">{t("Fiscal Data (U.S. Treasury)", "Fiscal Data (Tesoro de EE. UU., en inglés)")}</Src></li>
      </Deeper>
    </>
  );
}

// 7. Money in politics (short; /money has the full explainer)
function MoneyInPolitics() {
  const { t } = useLang();
  return (
    <>
      <p>{t("Candidates for Congress and President pay for their campaigns mostly with money they raise. Federal law limits who can give and how much, and requires campaigns to report to the Federal Election Commission (FEC).",
        "Los candidatos al Congreso y a la presidencia pagan sus campañas sobre todo con dinero que recaudan. La ley federal limita quién puede dar y cuánto, y exige que las campañas informen a la Comisión Federal de Elecciones (FEC).")}</p>
      <ul className="learn-points">
        <li><strong>{t("Individuals", "Personas")}</strong>{t(" can give a candidate up to a set amount per election ($3,500 in 2025–2026; primary and general count separately). Corporations and unions can't give directly to federal candidates.",
          " pueden dar a un candidato hasta un monto fijo por elección ($3,500 en 2025–2026; la primaria y la general cuentan por separado). Las empresas y los sindicatos no pueden dar directamente a candidatos federales.")}{" "}
          (<Src href="https://www.fec.gov/help-candidates-and-committees/candidate-taking-receipts/contribution-limits/">FEC</Src>)</li>
        <li><strong><Explain id="pac">PAC</Explain></strong>{t(": a committee that pools money, for example from a company's employees or a group's members, and gives to candidates within limits.", ": un comité que reúne dinero, por ejemplo de los empleados de una empresa o de los miembros de un grupo, y lo da a candidatos dentro de los límites.")}</li>
        <li><strong>{t("Super PAC", "Super PAC")}</strong>{t(": can raise unlimited amounts, including from corporations and unions, and spend to support or oppose candidates, but can't give to or coordinate with them. That spending is ", ": puede recaudar montos ilimitados, incluso de empresas y sindicatos, y gastar para apoyar u oponerse a candidatos, pero no puede darles dinero ni coordinar con ellos. Ese gasto es ")}
          <Explain id="outside-spending">{t("outside spending", "gasto externo")}</Explain>. (<Src href="https://www.fec.gov/help-candidates-and-committees/filing-pac-reports/registering-super-pac">FEC</Src>)</li>
        <li><strong>{t("\"Employer\" lines", "Las líneas de \"empleador\"")}</strong>{t(" add up gifts from individuals who listed that employer. They are not money from the company itself.", " suman donaciones de personas que indicaron ese empleador. No son dinero de la empresa misma.")}</li>
        <li><strong>{t("Not disclosed", "Lo que no se divulga")}</strong>{t(": names of people giving $200 or less in a cycle (", ": los nombres de quienes dan $200 o menos en un ciclo (")}<Explain id="small-dollar">{t("small gifts", "donaciones pequeñas")}</Explain>{t("), and the donors of some groups, such as certain nonprofits, that spend on elections.", "), y los donantes de algunos grupos, como ciertas organizaciones sin fines de lucro, que gastan en elecciones.")}</li>
      </ul>
      <Live>
        <Example title={t("Your members' campaign money", "El dinero de campaña de sus miembros")}>
          <p>{t("Every member page has a Campaign money section with FEC totals by cycle, gifts by size, top employers of donors, PACs and outside spending.",
            "Cada página de miembro tiene una sección de Dinero de campaña con los totales de la FEC por ciclo, las donaciones por tamaño, los principales empleadores de los donantes, los PAC y el gasto externo.")}</p>
          <div><LookupInline /> · <Link to="/members">{t("All members of Congress", "Todos los miembros del Congreso")}</Link></div>
        </Example>
      </Live>
      <Deeper>
        <li><Link to="/trades">{t("Stock trades members report, by member and by security", "Operaciones bursátiles que informan los miembros, por miembro y por valor")}</Link></li>
        <li><Link to="/money">{t("Money in politics: the full explainer", "El dinero en la política: la explicación completa")}</Link></li>
        <li><Link to="/methods#money">{t("How this site shows campaign finance data", "Cómo este sitio muestra los datos de financiamiento de campañas")}</Link></li>
        <li><Src href="https://www.fec.gov/introduction-campaign-finance/understanding-ways-support-federal-candidates">{t("Ways to support federal candidates (FEC)", "Formas de apoyar a candidatos federales (FEC, en inglés)")}</Src></li>
      </Deeper>
    </>
  );
}

// 8. Lobbying
function Lobbying({ ex }) {
  const { t } = useLang();
  const l = ex?.lobbying;
  return (
    <>
      <p>{t("Lobbying is trying to influence what the government does by contacting officials on behalf of a client: a company, union, nonprofit, city or other group. It is legal, and under the Lobbying Disclosure Act it must be reported.",
        "El cabildeo es intentar influir en lo que hace el gobierno contactando a funcionarios en nombre de un cliente: una empresa, un sindicato, una organización sin fines de lucro, una ciudad u otro grupo. Es legal y, según la Ley de Divulgación de Cabildeo, debe informarse.")}</p>
      <ul className="learn-points">
        <li>{t("Lobbying firms and organizations that pass the law's thresholds register with the Secretary of the Senate and the Clerk of the House.", "Las firmas y organizaciones de cabildeo que superan los umbrales de la ley se inscriben ante la Secretaría del Senado y el Secretario de la Cámara.")}</li>
        <li>{t("Every quarter they file a ", "Cada trimestre presentan un ")}<Explain id="lobbying">{t("report (LD-2)", "informe (LD-2)")}</Explain>{t(" for each client: the issues and bills they lobbied on, which parts of government they contacted, and how much they were paid or spent overall.", " por cada cliente: los temas y proyectos sobre los que hicieron cabildeo, qué partes del gobierno contactaron y cuánto cobraron o gastaron en total.")}</li>
        <li>{t("A report lists a bill but doesn't say whether the client supported or opposed it. The money reported covers all of a report's issues together, so there's no dollar amount per bill.",
          "Un informe menciona un proyecto pero no dice si el cliente lo apoyaba o se oponía. El dinero informado cubre todos los temas del informe juntos, así que no hay un monto por proyecto.")}</li>
      </ul>
      <p className="fine">{t("Source: ", "Fuente: ")}<Src href="https://lobbyingdisclosure.house.gov/ldaguidance.pdf">{t("Lobbying Disclosure Act guidance (House and Senate)", "Guía de la Ley de Divulgación de Cabildeo (Cámara y Senado, en inglés)")}</Src>.</p>
      <Live>
        <Example title={t("The most-reported bill", "El proyecto con más informes")} rule={RULES.lobbying}>
          {ex == null || ex === false ? <Pending data={ex} /> : !l ? <p className="empty">{t("No lobbying reports in our records name a bill yet.", "Todavía ningún informe de cabildeo en nuestros registros menciona un proyecto.")}</p> : (
            <p><BillLink b={l} /><br />
              <span className="fine-plain">{t(`${l.clients.toLocaleString()} organizations reported lobbying on it. `, `${l.clients.toLocaleString("es-US")} organizaciones informaron cabildeo sobre este proyecto. `)}</span>
              <Link to={`/bill/${l.congress}/${l.bill_type}/${l.number}#lobbying`}>{t("See the reports on its page", "Vea los informes en su página")}</Link></p>
          )}
        </Example>
        <p className="fine">{t("Reports retrieved from LDA.gov. The Senate Office of Public Records can't vouch for data or analyses derived from these reports after they're retrieved.", "Informes obtenidos de LDA.gov. La Oficina de Registros Públicos del Senado no puede garantizar los datos ni los análisis derivados de estos informes después de obtenerlos.")}</p>
      </Live>
      <Deeper>
        <li><Link to="/methods#lobbying">{t("How this site reads lobbying reports", "Cómo este sitio lee los informes de cabildeo")}</Link></li>
        <li><Src href="https://lda.gov/filings/public/filing/search/">{t("Search every report (LDA.gov)", "Buscar todos los informes (LDA.gov, en inglés)")}</Src></li>
      </Deeper>
    </>
  );
}

// 9. The courts
function Courts({ ex }) {
  const { t } = useLang();
  const court = useJson("/data/justices.json");
  return (
    <>
      <p>{t("The federal courts decide cases about the Constitution and federal law. Most cases start in one of 94 district courts, where trials are held. A losing side can usually appeal to one of 13 courts of appeals. Above them is the Supreme Court.",
        "Los tribunales federales deciden casos sobre la Constitución y las leyes federales. La mayoría de los casos empieza en uno de los 94 tribunales de distrito, donde se celebran los juicios. La parte que pierde normalmente puede apelar ante uno de los 13 tribunales de apelaciones. Por encima está la Corte Suprema.")}{" "}
        (<Src href="https://www.uscourts.gov/about-federal-courts/court-role-and-structure">uscourts.gov</Src>)</p>
      <ul className="learn-points">
        <li>{t("The Supreme Court chooses which cases to hear and agrees to hear a small share of those it is asked to review. Its decisions bind all other courts.", "La Corte Suprema elige qué casos escuchar y acepta una pequeña parte de los que se le piden revisar. Sus decisiones obligan a todos los demás tribunales.")}</li>
        <li>{t("Courts can rule that a law or an action of the government conflicts with the Constitution, and so can't be enforced. This is called judicial review.", "Los tribunales pueden decidir que una ley o una acción del gobierno contradice la Constitución y, por lo tanto, no puede aplicarse. Esto se llama control judicial (judicial review).")}</li>
        <li>{t("Federal judges are nominated by the President and confirmed by the Senate, and serve \"during good behaviour\", which in practice means for life unless they retire or are impeached and removed. Congress sets the number of justices by law; it is nine.",
          "Los jueces federales son nominados por el Presidente y confirmados por el Senado, y sirven \"mientras observen buena conducta\", lo que en la práctica significa de por vida salvo que se retiren o sean acusados y destituidos. El Congreso fija por ley el número de magistrados; son nueve.")}{" "}
          (<Src href={`${CA}/article-3/section-1/`}>{t("Art. III, Sec. 1", "Art. III, Secc. 1")}</Src>)</li>
        <li>{t("Each state also has its own courts, which decide most cases about state law.", "Cada estado también tiene sus propios tribunales, que deciden la mayoría de los casos sobre la ley estatal.")}</li>
      </ul>
      <Live>
        <Example title={t("The justices today", "Los magistrados hoy")} rule={["As listed on the Supreme Court's website.", "Según el sitio web de la Corte Suprema."]}>
          {court == null ? <Pending data={null} /> : !court ? <p className="empty">{t("The list didn't load.", "La lista no se cargó.")}</p> : (
            <ul className="plain">
              {court.justices.map((j) => <li key={j.name}>{j.name}{j.title === "chief" && <>, {t("Chief Justice", "Presidente de la Corte")}</>} <span className="fine">· {t(`since ${date(j.seated)}, nominated by ${j.nominated_by}`, `desde el ${date(j.seated)}, nominado(a) por ${j.nominated_by}`)}</span></li>)}
            </ul>
          )}
        </Example>
        <Example title={t("The most recent confirmation vote in the Senate", "La votación de confirmación más reciente en el Senado")} rule={RULES.vote}>
          {ex == null || ex === false ? <Pending data={ex} /> : <VoteBlock v={ex.votes?.confirmation} />}
          <p className="fine">{t("Confirmations include judges and executive branch officials.", "Las confirmaciones incluyen jueces y funcionarios del poder ejecutivo.")} <Link to="/nominations">{t("All nominations", "Todas las nominaciones")}</Link></p>
        </Example>
      </Live>
      <Deeper>
        <li><Link to="/court">{t("The Supreme Court: cases and decisions", "La Corte Suprema: casos y decisiones")}</Link></li>
        <li><Link to="/government">{t("The three branches, with the justices", "Los tres poderes, con los magistrados")}</Link></li>
        <li><Src href="https://www.supremecourt.gov/opinions/opinions.aspx">{t("Supreme Court opinions (supremecourt.gov)", "Opiniones de la Corte Suprema (supremecourt.gov, en inglés)")}</Src></li>
      </Deeper>
    </>
  );
}

// 10. Elections and voting
function Elections() {
  const { t } = useLang();
  const year = nextElectionYear(todayLocal());
  return (
    <>
      <p>{t("Elections in the United States are run by states and counties, so many rules differ by state: registration deadlines, ID, mail voting and the type of primary. vote.gov leads to every state's official rules.",
        "En Estados Unidos, las elecciones las organizan los estados y los condados, así que muchas reglas cambian según el estado: las fechas límite de inscripción, la identificación, el voto por correo y el tipo de primaria. vote.gov lleva a las reglas oficiales de cada estado.")}</p>
      <ul className="learn-points">
        <li><strong>{t("Registering", "Inscribirse")}</strong>{t(": U.S. citizens 18 or older can vote in federal elections once registered (North Dakota has no voter registration). ", ": los ciudadanos de EE. UU. de 18 años o más pueden votar en elecciones federales una vez inscritos (Dakota del Norte no tiene inscripción de votantes). ")}
          (<Src href={`${CA}/amendment-26/`}>{t("26th Amendment", "Enmienda 26")}</Src>)</li>
        <li><strong>{t("Primary", "Primaria")}</strong>{t(": chooses who will be on the general election ballot. Some states let only a party's registered members vote in its primary; others are open to everyone. California uses a \"top-two\" primary, where the two candidates with the most votes advance, whatever their party.",
          ": elige quién estará en la boleta de la elección general. Algunos estados solo dejan votar en la primaria de un partido a sus miembros inscritos; otros la abren a todos. California usa una primaria de \"los dos primeros\", en la que avanzan los dos candidatos con más votos, sea cual sea su partido.")}{" "}
          (<Src href="https://www.eac.gov/voters/primary-election-types">EAC</Src>)</li>
        <li><strong>{t("General election", "Elección general")}</strong>{t(": for federal offices, the Tuesday after the first Monday in November in even-numbered years. All House seats and about a third of Senate seats are on the ballot each time.", ": para cargos federales, el martes después del primer lunes de noviembre en años pares. Todos los escaños de la Cámara y cerca de un tercio de los del Senado están en la boleta cada vez.")}</li>
        <li><strong>{t("President", "Presidente")}</strong>{t(": chosen every four years by 538 electors, as many per state as its members of Congress, plus 3 for DC; 270 wins. ", ": se elige cada cuatro años por 538 electores, tantos por estado como sus miembros del Congreso, más 3 por DC; 270 ganan. ")}
          (<Link to="/electoral-college">{t("The Electoral College, state by state", "El Colegio Electoral, estado por estado")}</Link>)</li>
        <li><strong>{t("District lines", "Los distritos")}</strong>{t(": after each census, House seats are divided among the states by population, and states redraw district lines. In some states the legislature draws them; in others, a commission. Some states redrew lines again mid-decade.",
          ": después de cada censo, los escaños de la Cámara se reparten entre los estados según la población, y los estados vuelven a trazar los distritos. En algunos estados los traza la legislatura; en otros, una comisión. Algunos estados volvieron a trazarlos a mitad de década.")}{" "}
          (<Src href="https://www.census.gov/programs-surveys/decennial-census/about/rdo.html">{t("Census Bureau", "Oficina del Censo")}</Src>)</li>
      </ul>
      <Live>
        <Example title={t("The next general election", "La próxima elección general")} rule={["The next federal general election date, from the rule in federal law.", "La fecha de la próxima elección general federal, según la regla de la ley federal."]}>
          <p>{date(generalElectionDate(year))}</p>
          <p><Link to="/my-ballot">{t(`Your ${year} ballot`, `Su boleta de ${year}`)}</Link> · <Link to={`/on-the-ballot?year=${year}`}>{t("Every seat on the ballot", "Todos los escaños en la boleta")}</Link> · <Link to="/elections">{t("Registered candidates", "Candidatos inscritos")}</Link></p>
        </Example>
        <Example title={t("Is your district changing?", "¿Cambia su distrito?")}>
          <p>{t("Look up your address: if your House district changes when the next Congress begins, the results show your current and new district side by side.", "Busque su dirección: si su distrito de la Cámara cambia cuando empiece el próximo Congreso, los resultados muestran su distrito actual y el nuevo lado a lado.")}</p>
          <div><LookupInline /> · <Link to="/map">{t("District map", "Mapa de distritos")}</Link></div>
        </Example>
      </Live>
      <Deeper>
        <li><Link to="/first-time-voter">{t("First time voting? Three steps", "¿Va a votar por primera vez? Tres pasos")}</Link></li>
        <li><Link to="/electoral-college">{t("The Electoral College: maps and people per electoral vote", "El Colegio Electoral: mapas y personas por voto electoral")}</Link></li>
        <li><Src href={t("https://vote.gov/", "https://vote.gov/es/")}>{t("Register to vote (vote.gov)", "Inscribirse para votar (vote.gov)")}</Src></li>
        <li><Src href="https://usa.gov/midterm-state-and-local-elections">{t("Congressional, state and local elections (USA.gov)", "Elecciones al Congreso, estatales y locales (USA.gov)")}</Src></li>
        <li><Link to="/methods#new-lines">{t("How this site finds your new district", "Cómo este sitio encuentra su nuevo distrito")}</Link></li>
      </Deeper>
    </>
  );
}

// 11. State and local government
function StateLocal() {
  const { t } = useLang();
  const oc = useJson("/data/local/ca-orange-agendas.json");
  const next = oc?.meetings?.[0];
  return (
    <>
      <p>{t("Powers the Constitution doesn't give the federal government belong to the states or the people. Each state has its own constitution, and most follow the federal pattern of three branches.",
        "Los poderes que la Constitución no da al gobierno federal pertenecen a los estados o al pueblo. Cada estado tiene su propia constitución, y la mayoría sigue el modelo federal de tres poderes.")}{" "}
        (<Src href={`${CA}/amendment-10/`}>{t("10th Amendment", "Enmienda 10")}</Src>)</p>
      <ul className="learn-points">
        <li><strong>{t("Governor", "Gobernador")}</strong>{t(": the state's chief executive. Signs or vetoes state bills and runs state agencies. Many states also elect other statewide officers, such as an attorney general.", ": el jefe del ejecutivo estatal. Firma o veta los proyectos estatales y dirige las agencias del estado. Muchos estados también eligen otros cargos estatales, como un fiscal general.")}</li>
        <li><strong>{t("State legislature", "Legislatura estatal")}</strong>{t(": writes state laws and passes the state budget. Every state has two chambers except Nebraska, which has one. In California, they are the Assembly (80 members) and the Senate (40).", ": redacta las leyes estatales y aprueba el presupuesto del estado. Todos los estados tienen dos cámaras salvo Nebraska, que tiene una. En California son la Asamblea (80 miembros) y el Senado (40).")}{" "}
          (<Src href="https://www.legislature.ca.gov/">{t("California Legislature", "Legislatura de California")}</Src>)</li>
        <li><strong>{t("County", "Condado")}</strong>{t(": counties run elections, jails, public health and social services, and govern areas outside cities. In California, each county has a five-member Board of Supervisors.", ": los condados organizan las elecciones, las cárceles, la salud pública y los servicios sociales, y gobiernan las zonas fuera de las ciudades. En California, cada condado tiene una Junta de Supervisores de cinco miembros.")}{" "}
          (<Src href="https://board.oc.gov/about-board">{t("OC Board of Supervisors", "Junta de Supervisores de OC")}</Src>)</li>
        <li><strong>{t("City", "Ciudad")}</strong>{t(": a city council passes local laws (ordinances), sets the city budget and decides on zoning, local streets and parks. Each city's charter or state law sets its council's size and terms.", ": un concejo municipal aprueba las leyes locales (ordenanzas), fija el presupuesto de la ciudad y decide sobre zonificación, calles y parques locales. La carta orgánica de cada ciudad o la ley estatal fija el tamaño y los períodos de su concejo.")}</li>
      </ul>
      <p>{t("In many states, voters can also decide laws directly through ballot measures.", "En muchos estados, los votantes también pueden decidir leyes directamente mediante medidas en la boleta.")}</p>
      <Live>
        <Example title={t("Next Orange County Board of Supervisors meeting", "Próxima reunión de la Junta de Supervisores del Condado de Orange")} rule={["The next meeting the Clerk of the Board has posted.", "La próxima reunión que ha publicado la Secretaría de la Junta."]}>
          {oc == null ? <Pending data={null} /> : !next ? <p className="empty">{t("No upcoming meeting posted.", "No hay una próxima reunión publicada.")}</p> : (
            <p><span lang="en">{next.title}</span>, {date(next.date)}{next.time && <> · {t(next.time, clockText(next.time))}</>}
              {next.agenda_url && <> · <Src href={next.agenda_url}>{t("Agenda (PDF)", "Agenda (PDF)")}</Src></>}</p>
          )}
          <p><Link to="/local/ca-orange">{t("Orange County officials and meetings", "Funcionarios y reuniones del Condado de Orange")}</Link></p>
        </Example>
        <Example title={t("California", "California")}>
          <p><Link to="/officials">{t("State officials", "Funcionarios estatales")}</Link> · <Link to="/measures">{t("2028 statewide ballot measures", "Medidas estatales en la boleta de 2028")}</Link></p>
        </Example>
      </Live>
      <Deeper>
        <li><Link to="/who-does-what">{t("Who does what: state, county and city offices compared", "Quién hace qué: cargos estatales, de condado y municipales comparados")}</Link></li>
        <li><Src href="https://usa.gov/election-office">{t("Find your state and local election office (USA.gov)", "Encuentre su oficina electoral estatal y local (USA.gov)")}</Src></li>
      </Deeper>
    </>
  );
}

export const TOPIC_BODIES = {
  "who-represents-you": WhoRepresentsYou,
  "congress-day-to-day": CongressDayToDay,
  "how-a-bill-becomes-law": BillBecomesLaw,
  "how-to-read-a-vote": ReadingAVote,
  "parties-and-leadership": PartiesLeadership,
  "budget-and-spending": BudgetSpending,
  "money-in-politics": MoneyInPolitics,
  lobbying: Lobbying,
  "the-courts": Courts,
  "elections-and-voting": Elections,
  "state-and-local": StateLocal,
};
