import { Link } from "react-router-dom";
import { SRC } from "../lib/moneySources.js";

// The /money explainer in English, in pieces that /money puts behind taps (Spanish: MoneyGuideEs.jsx; change both together). Every rule links
// to the FEC page, IRS page or section of law that states it. Plain description only: what the rules
// are and what the reports show, never whether the rules are good.
export function WhoCanGive() {
  return (
    <div className="prose">
      <p>
        Every candidate for Congress has a <strong>campaign committee</strong> that takes in money and
        spends it. It reports both to the Federal Election Commission (FEC) on a set schedule, and the
        FEC publishes the reports. The totals on this site come from those reports, counted by two-year
        election cycle (for example, January 2025 through December 2026).
      </p>

      <ul>
        <li>
          <strong>A person</strong> can give a candidate up to <strong>$3,500 per election</strong> in
          2025–2026. A primary and a general election count separately. The limit rises with inflation
          every two years.{" "}<a href={SRC.limits}>FEC: contribution limits</a>
        </li>
        <li>
          <strong>The candidate</strong> can put in any amount of their own money; there is no limit.
          Candidates can also lend money to their campaign.{" "}<a href={SRC.whoCanGive}>FEC: who can and can't contribute</a>
        </li>
        <li>
          <strong>Corporations and labor unions</strong> can't give to a candidate from their own funds.{" "}
          <a href={SRC.whoCanGive}>FEC</a>, <a href={SRC.corporations}>52 U.S.C. § 30118</a>
        </li>
      </ul>
    </div>
  );
}

export function KindsOfCommittees() {
  return (
    <div className="prose">
      <dl className="defs">
        <dt>Corporate and union PACs</dt>
        <dd>
          A company or union can set up a political action committee (the law calls it a "separate
          segregated fund"). The PAC may ask for money only from a limited group tied to the
          organization, such as its executives and shareholders, or a union's members. The organization
          can pay the PAC's running costs, but the money a PAC gives to candidates is money those people
          gave it.{" "}<a href={SRC.ssf}>FEC: who can contribute to an SSF</a>
        </dd>
        <dt>Other PACs</dt>
        <dd>
          PACs not tied to a company or union can ask anyone for money. Most PACs that give to candidates
          (the FEC calls them multicandidate PACs) can give each candidate up to $5,000 per election. A <strong>leadership PAC</strong> is one a
          member of Congress sets up or runs; it is a separate committee from the member's
          campaign.{" "}<a href={SRC.pacTypes}>FEC: types of PACs</a>, <a href={SRC.limits}>limits</a>
        </dd>
        <dt>Party committees</dt>
        <dd>
          National, state and local party committees can give a candidate up to $5,000 per election. A
          national party and its Senate campaign committee together can give up to $62,000 to a Senate
          candidate. Parties can also spend money in coordination with a candidate, within separate
          limits; that spending is not a gift to the campaign and isn't in the "party money" column
          below.{" "}<a href={SRC.limits}>FEC: limits</a>, <a href={SRC.limitsLaw}>52 U.S.C. § 30116(d)</a>
        </dd>
        <dt>Super PACs</dt>
        <dd>
          Super PACs can take unlimited amounts from people, companies, unions and other groups, and
          spend it to support or oppose candidates, but only on their own: they don't give to campaigns,
          and their spending ("independent expenditures") may not be made in cooperation with a candidate
          or campaign. This site lists that spending as <strong>outside spending</strong>, for or against
          a candidate.{" "}<a href={SRC.pacTypes}>FEC: super PACs</a>, <a href={SRC.definitions}>52 U.S.C. § 30101(17)</a>
        </dd>
      </dl>
    </div>
  );
}

export function EmployerLine() {
  return (
    <div className="prose">
      <p>
        When a person's gifts to a campaign add up to more than $200, the campaign reports the donor's
        name, address, occupation and employer. A list of "donors' employers" adds up gifts from
        <em> people</em> who wrote that employer on the form. It is not money from the company, which
        can't give to candidates.{" "}<a href={SRC.definitions}>52 U.S.C. § 30101(13)</a>, <a href={SRC.reports}>§ 30104(b)(3)</a>
      </p>
    </div>
  );
}

export function NotShownDetails() {
  return (
    <div className="prose">
      <ul>
        <li>
          <strong>Small gifts.</strong> A donor who gives a campaign $200 or less in the cycle isn't named;
          the campaign reports those gifts as one total. That's why this site can say how much came in
          small gifts but not from whom or from where.{" "}<a href={SRC.reports}>52 U.S.C. § 30104(b)(3)(A)</a>
        </li>
        <li>
          <strong>Donors to nonprofit groups.</strong> Groups organized under section 501(c)(4) (social
          welfare) or 501(c)(6) (trade associations, business leagues) generally don't have to make their
          donors public. When such a group spends on an election, its FEC report names the group and only
          those donors who gave for that purpose.{" "}<a href={SRC.irsDonors}>IRS: contributors' identities</a>,{" "}
          <a href={SRC.reports}>52 U.S.C. § 30104(c)</a>
        </li>
        <li>
          <strong>Who is behind an LLC or nonprofit that gives to a super PAC.</strong> A super PAC
          reports who gave it money. When the giver is a company, LLC or nonprofit, the report names that
          organization, not the people who funded it.{" "}<a href={SRC.reports}>52 U.S.C. § 30104(b)(3)(A)</a>,{" "}
          <a href={SRC.definitions}>§ 30101(11)</a>
        </li>
        <li>
          <strong>Anything after the last report.</strong> Every figure covers reports filed through a
          date, shown next to it. Money raised after that date isn't in it yet.
        </li>
      </ul>
    </div>
  );
}

export function MoneyLinks() {
  return (
    <ul className="plain see-live">
      <li><a href="#compare">How members of Congress compare</a>: every current member, with each chamber's median.</li>
      <li><Link to="/members">Any member's page</Link>, under "Campaign money": totals by cycle, gift sizes, where itemized donors live, donors' employers as filed, PACs that gave, and outside spending.</li>
      <li><Link to="/elections">2028 candidates</Link>: money raised by people who have filed to run.</li>
      <li><Link to="/methods#money">How these figures are put together</Link>, and <Link to="/glossary">the glossary</Link> for terms like PAC.</li>
      <li><a href={SRC.fecCandidates}>FEC.gov</a>: every report, as filed.</li>
    </ul>
  );
}
