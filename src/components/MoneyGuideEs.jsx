import { Link } from "react-router-dom";
import { SRC } from "../lib/moneySources.js";

// La guía de /money en español, en partes que /money pone detrás de un toque (inglés: MoneyGuide.jsx; cambie ambos a la vez).
export function WhoCanGiveEs() {
  return (
    <div className="prose">
      <p>
        Cada candidato al Congreso tiene un <strong>comité de campaña</strong> que recibe dinero y lo gasta.
        Informa ambas cosas a la Comisión Federal de Elecciones (FEC) según un calendario fijo, y la FEC
        publica los informes. Los totales de este sitio vienen de esos informes, contados por ciclo electoral
        de dos años (por ejemplo, de enero de 2025 a diciembre de 2026).
      </p>

      <ul>
        <li>
          <strong>Una persona</strong> puede dar a un candidato hasta <strong>$3,500 por elección</strong> en
          2025–2026. La primaria y la elección general cuentan por separado. El límite sube con la inflación
          cada dos años.{" "}<a href={SRC.limits}>FEC: límites de contribución (en inglés)</a>
        </li>
        <li>
          <strong>El candidato</strong> puede aportar cualquier cantidad de su propio dinero; no hay límite.
          También puede prestarle dinero a su campaña.{" "}<a href={SRC.whoCanGive}>FEC: quién puede contribuir (en inglés)</a>
        </li>
        <li>
          <strong>Las empresas y los sindicatos</strong> no pueden dar a un candidato de sus propios fondos.{" "}
          <a href={SRC.whoCanGive}>FEC</a>, <a href={SRC.corporations}>52 U.S.C. § 30118</a>
        </li>
      </ul>
    </div>
  );
}

export function KindsOfCommitteesEs() {
  return (
    <div className="prose">
      <dl className="defs">
        <dt>PAC de empresas y sindicatos</dt>
        <dd>
          Una empresa o un sindicato puede crear un comité de acción política (PAC; la ley lo llama "fondo
          separado segregado"). El PAC solo puede pedir dinero a un grupo limitado vinculado a la
          organización, como sus ejecutivos y accionistas, o los miembros de un sindicato. La organización
          puede pagar los gastos de funcionamiento del PAC, pero el dinero que el PAC da a los candidatos es
          dinero que esas personas le dieron.{" "}<a href={SRC.ssf}>FEC: quién puede contribuir a un SSF (en inglés)</a>
        </dd>
        <dt>Otros PAC</dt>
        <dd>
          Los PAC que no están vinculados a una empresa o sindicato pueden pedir dinero a cualquiera. La
          mayoría de los PAC que dan a candidatos (la FEC los llama PAC multicandidato) pueden dar a cada
          candidato hasta $5,000 por elección. Un <strong>PAC de liderazgo</strong> es uno que un miembro del
          Congreso crea o dirige; es un comité separado de la campaña del miembro.{" "}
          <a href={SRC.pacTypes}>FEC: tipos de PAC (en inglés)</a>, <a href={SRC.limits}>límites</a>
        </dd>
        <dt>Comités de partido</dt>
        <dd>
          Los comités nacionales, estatales y locales de un partido pueden dar a un candidato hasta $5,000
          por elección. Un partido nacional y su comité de campaña al Senado pueden dar juntos hasta $62,000 a
          un candidato al Senado. Los partidos también pueden gastar en coordinación con un candidato, con
          límites aparte; ese gasto no es una donación a la campaña y no está en la columna "dinero del
          partido" de abajo.{" "}<a href={SRC.limits}>FEC: límites</a>, <a href={SRC.limitsLaw}>52 U.S.C. § 30116(d)</a>
        </dd>
        <dt>Super PAC</dt>
        <dd>
          Los super PAC pueden recibir montos ilimitados de personas, empresas, sindicatos y otros grupos, y
          gastarlos para apoyar a candidatos u oponerse a ellos, pero solo por su cuenta: no dan dinero a las
          campañas, y su gasto ("gastos independientes") no puede hacerse en cooperación con un candidato o
          campaña. Este sitio muestra ese gasto como <strong>gasto externo</strong>, a favor o en contra de un
          candidato.{" "}<a href={SRC.pacTypes}>FEC: super PAC (en inglés)</a>, <a href={SRC.definitions}>52 U.S.C. § 30101(17)</a>
        </dd>
      </dl>
    </div>
  );
}

export function EmployerLineEs() {
  return (
    <div className="prose">
      <p>
        Cuando las donaciones de una persona a una campaña suman más de $200, la campaña informa el nombre,
        la dirección, la ocupación y el empleador del donante. Una lista de "empleadores de los donantes"
        suma las donaciones de <em>personas</em> que escribieron ese empleador en el formulario. No es dinero
        de la empresa, que no puede dar a candidatos.{" "}<a href={SRC.definitions}>52 U.S.C. § 30101(13)</a>, <a href={SRC.reports}>§ 30104(b)(3)</a>
      </p>
    </div>
  );
}

export function NotShownDetailsEs() {
  return (
    <div className="prose">
      <ul>
        <li>
          <strong>Las donaciones pequeñas.</strong> No se nombra a quien da a una campaña $200 o menos en el
          ciclo; la campaña informa esas donaciones como un solo total. Por eso este sitio puede decir cuánto
          llegó en donaciones pequeñas, pero no de quién ni de dónde.{" "}<a href={SRC.reports}>52 U.S.C. § 30104(b)(3)(A)</a>
        </li>
        <li>
          <strong>Los donantes de grupos sin fines de lucro.</strong> Los grupos organizados bajo la sección
          501(c)(4) (bienestar social) o 501(c)(6) (asociaciones comerciales y gremiales) por lo general no
          tienen que hacer públicos sus donantes. Cuando un grupo así gasta en una elección, su informe a la
          FEC nombra al grupo y solo a los donantes que dieron con ese fin.{" "}
          <a href={SRC.irsDonors}>IRS: identidad de los contribuyentes (en inglés)</a>, <a href={SRC.reports}>52 U.S.C. § 30104(c)</a>
        </li>
        <li>
          <strong>Quién está detrás de una LLC o entidad sin fines de lucro que da a un super PAC.</strong> Un
          super PAC informa quién le dio dinero. Cuando quien da es una empresa, una LLC o una entidad sin
          fines de lucro, el informe nombra a esa organización, no a las personas que la financiaron.{" "}
          <a href={SRC.reports}>52 U.S.C. § 30104(b)(3)(A)</a>, <a href={SRC.definitions}>§ 30101(11)</a>
        </li>
        <li>
          <strong>Lo posterior al último informe.</strong> Cada cifra cubre los informes presentados hasta una
          fecha, que se indica a su lado. El dinero recaudado después aún no está incluido.
        </li>
      </ul>
    </div>
  );
}

export function MoneyLinksEs() {
  return (
    <ul className="plain see-live">
      <li><a href="#compare">Cómo se comparan los miembros del Congreso</a>: todos los miembros actuales, con la mediana de cada cámara.</li>
      <li><Link to="/members">La página de cualquier miembro</Link>, en "Dinero de campaña": totales por ciclo, montos de las donaciones, dónde viven los donantes detallados, empleadores de los donantes tal como se declararon, PAC que donaron y gasto externo.</li>
      <li><Link to="/elections">Candidatos de 2028</Link>: dinero recaudado por quienes se inscribieron para competir.</li>
      <li><Link to="/methods#money">Cómo se calculan estas cifras</Link>, y <Link to="/glossary">el glosario</Link> para términos como PAC.</li>
      <li><a href={SRC.fecCandidates}>FEC.gov (en inglés)</a>: todos los informes, tal como se presentaron.</li>
    </ul>
  );
}
