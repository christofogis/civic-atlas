import { useLang } from "../lib/i18n.jsx";

// The four levels of government as a plain ordered list drawn as narrowing tiers: federal, state,
// county, city. The list is the text equivalent; the drawing is only borders and widths, so it
// follows the light and dark themes. mine: optional { federal, state, county, city } arrays of
// the visitor's officials (name and badge nodes) from their remembered lookup.
export default function LevelsDiagram({ mine, stateLabel }) {
  const { t } = useLang();
  const tiers = [
    { id: "federal", name: t("Federal", "Federal"), area: t("The whole country", "Todo el país"), offices: t("President, Vice President, U.S. Senate, U.S. House", "Presidente, Vicepresidente, Senado y Cámara de EE. UU.") },
    { id: "state", name: t("State", "Estatal"), area: stateLabel ?? t("One state", "Un estado"), offices: t("Governor, other statewide offices, state legislature", "Gobernador, otros cargos estatales, legislatura estatal") },
    { id: "county", name: t("County", "Condado"), area: t("One county", "Un condado"), offices: t("Board of Supervisors, officers elected countywide", "Junta de Supervisores, funcionarios elegidos en todo el condado") },
    { id: "city", name: t("City", "Ciudad"), area: t("One city; unincorporated areas have no city government", "Una ciudad; las zonas no incorporadas no tienen gobierno municipal"), offices: t("City council", "Concejo municipal") },
  ];
  return (
    <figure className="levels-diagram">
      <figcaption>{t("Four levels of government, from the widest area to the closest", "Cuatro niveles de gobierno, del área más amplia a la más cercana")}</figcaption>
      <ol>
        {tiers.map((tier, i) => (
          <li key={tier.id} className={`tier tier-${tier.id}`} style={{ "--tier": i }}>
            <span className="tier-name">{tier.name}</span>
            <span className="tier-area">{tier.area}</span>
            <span className="tier-offices">{tier.offices}</span>
            {mine?.[tier.id]?.length > 0 && (
              <span className="tier-mine">{t("Yours: ", "Suyos: ")}
                {mine[tier.id].map((m, j) => <span key={m.key}>{j ? ", " : ""}{m.node}</span>)}
              </span>
            )}
          </li>
        ))}
      </ol>
    </figure>
  );
}
