import { useEffect } from "react";
import AccuracyStatus from "../components/AccuracyStatus.jsx";
import { Link, useLocation } from "react-router-dom";
import { getLang } from "../lib/lang.js";
import MethodsEs from "./MethodsEs.jsx";
import { ACCOUNTS_ENABLED, AUTH_GOOGLE_ENABLED } from "../lib/config.js";

// How every number on the site is produced. Keep this in step with the code:
// supabase/migrations/*_member_vote_stats.sql and scripts/ingest/*.
export default function Methods() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  if (getLang() === "es") return <MethodsEs />;
  return (
    <main className="page prose">
      <h1>How this site works</h1>
      <p className="lede">
        Every figure here comes from official public records, is calculated the same way for every
        member of Congress, and links back to its source. This page explains how.
      </p>

      <h2 id="presenting">How we present things</h2>
      <p>
        The rules below say how pages are laid out and worded. They apply to every page, the same way for
        every party and official, and the editorial rules (neutral words, a source on every fact, AI text
        labeled) come first when the two ever pull apart.
      </p>
      <ol>
        <li><strong>Answer first.</strong> A page or section opens with what happened, in plain words, before codes, numbers or procedure names.</li>
        <li><strong>A vote leads with the member's position</strong> and a plain topic. The bill number and the clerk's wording go on a second line.</li>
        <li><strong>One main action per screen.</strong> Everything else sits under a short "More" heading.</li>
        <li><strong>About four items in view at once.</strong> More detail is one tap deeper, chosen by the same rule for every member.</li>
        <li><strong>Plain words.</strong> Acronyms and legal terms are explained or replaced at first use, and sentences stay short (under about 25 words). Spanish pages translate the record's labels too (Sí and No, not Yea and Nay), with the official English one tap away.</li>
        <li><strong>Every number shows its unit, a comparison and its denominator</strong>, for example "29 of 959", with the chamber median beside it.</li>
        <li><strong>Ask before telling.</strong> "How would you have voted?" comes before the result, and the result is the recorded vote with its link. Your answer stays on the page; it isn't sent or saved.</li>
        <li><strong>Start from your own officials</strong> once you've looked up your address on this device.</li>
        <li><strong>Each fact carries its source on the same line</strong>, and each AI text carries one plain line saying what it is.</li>
        <li><strong>Never</strong> urgency, loss framing, social pressure ("most of your neighbors…"), scores or badges about the reader, or a story about who wins or loses.</li>
        <li><strong>Identical layout, length, order and wording for every party.</strong> Lists run alphabetically or by date.</li>
        <li><strong>Judge changes by whether real readers can say what happened</strong>, never by clicks or time on the site. No text is under 14 pixels, and nothing runs off the screen; a script checks both.</li>
      </ol>

      <h3 id="presenting-evidence">The evidence behind the main ones, and where it is weaker</h3>
      <p>
        We cite only studies whose pages we opened and checked. Most are small or were done on other groups
        (doctors, college students), so they are reasons to try an approach, not proof that it works here.
      </p>
      <ul>
        <li>
          <strong>Answer first (1, 2).</strong> An analysis of 45,237 page views found that people read about 20% of the
          words on an average web page, and at most 28% (<a href="https://www.nngroup.com/articles/how-little-do-users-read/">Nielsen Norman Group, "How Little Do Users Read?"</a>,
          using data from Weinreich and colleagues, 2008). That shows readers skim, which is why the answer goes at
          the top. It does not show that answer-first pages are understood better.
        </li>
        <li>
          <strong>Ask before telling (7).</strong> A review of ten study techniques rated practice testing, meaning trying to
          recall or answer, as "high utility," and rereading, highlighting and summarizing as "low" (<a href="https://www.psychologicalscience.org/journals/pspi/1529100612453266/">Dunlosky and colleagues, 2013, <em>Psychological Science in the Public Interest</em></a>).
          Those studies tested recall of material people had studied; a "Yes or No?" question about a bill is related but not
          the same. A separate experiment found that how curious people were about a question predicted how well they
          remembered its answer one to two weeks later (<a href="https://pubmed.ncbi.nlm.nih.gov/19619181/">Kang and colleagues, 2009, <em>Psychological Science</em></a>).
          That study was small, so we treat the evidence for curiosity as weak to moderate.
        </li>
        <li>
          <strong>Numbers with a denominator (6).</strong> In one study of 48 physicians on a mammography question, 8% answered correctly when
          the problem was given in probabilities and 46% when it was given as counts such as "10 of 1,000" (<a href="https://pure.mpg.de/pubman/item/item_2102742_6/component/file_2102741/GG_Overcoming_1999.pdf">Gigerenzer and Hoffrage, 1999</a>;
          see also <a href="https://pubmed.ncbi.nlm.nih.gov/11188724/">Hoffrage and colleagues, 2000, <em>Science</em></a>). The readers were doctors and the topic was medical, so it supports
          counts over percentages in principle; we haven't measured it on this site.
        </li>
        <li>
          <strong>A source on the same line (9).</strong> Professional fact-checkers checked a claim by leaving the page and looking
          elsewhere, while historians and Stanford students mostly stayed on it (10 fact-checkers, 10 historians, 25 students; <a href="https://purl.stanford.edu/yk133ht8603">Wineburg and McGrew, 2017</a>).
          A civics-course experiment that taught this "lateral reading" compared 136 students with 94 who didn't take it, without random assignment (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8012470">Brodsky and colleagues, 2021</a>).
          These studies are about how readers check things. They don't show that a link beside each fact makes people trust or understand more, only that it makes checking quick.
        </li>
      </ul>
      <p>
        <strong>Where we have no verified evidence.</strong> For plain words (5), government plain-language guidelines exist, but the ones we found cite no
        studies, so we don't claim research backs them. We write plainly because a record people can't read can't hold anyone
        accountable. The rules on one main action (3), about four items (4), starting from your officials (8), and judging by real readers (12) are design choices
        we have not tested here. Rules 10 and 11 are not findings at all: they come from the neutrality rule, which applies no
        matter what works best.
      </p>
      <p>
        <strong>How these changes were drafted.</strong> We drafted them with help from simulated readers aged 16 to 77, played by an AI.
        Those are guesses, not evidence. Rule 12 is the test: ask real readers what happened on a page, and keep a change only if more of them can say.
      </p>

      <h2 id="party-line">Party-line rate</h2>
      <p>
        A <strong>party-split vote</strong> is a roll call where a majority of the Democrats who voted
        and a majority of the Republicans who voted took opposite sides. Votes without a yes-or-no
        choice, such as quorum calls and the election of the Speaker, never count.
      </p>
      <p>
        A member's <strong>party-line rate</strong> is the share of their yes-or-no votes on party-split
        roll calls that matched their own party's majority. Missed votes and "present" votes are left
        out. Independents are compared with the party they caucus with, as recorded in the
        congress-legislators dataset.
      </p>
      <p>
        Only party-split votes are used because most roll calls in Congress are not contested along party
        lines; counting every vote would make nearly every member look alike. This follows the long-standing
        "party unity" approach used by congressional researchers.
      </p>
      <p>
        A high or low rate is not a judgment. It describes how often a member's votes matched their
        party's majority, nothing more. The rate isn't shown for fewer than 20 party-split votes.
      </p>

      <h2 id="party-split-list">Votes that differed from most of their party</h2>
      <p>
        From a member's page, the list of votes that differed shows every party-split roll call (defined
        above) where the member voted yes or no the opposite way from most of their own party. "Most"
        means the larger side among that party's members who voted yes or no on that roll call, as the
        party was recorded on that vote, so a member who changed parties is compared with the party they
        belonged to on each date. Each row shows how that party's members voted, for example
        "Democrats: 44 Yea, 3 Nay", and links to the official roll call.
      </p>
      <p>
        Counting rules: the figure at the top, "N of M party-split votes", uses the same votes as the
        party-line rate, so N plus the votes that matched their party equals M. A roll call where the member
        was recorded as Not Voting, Present or anything other than yes or no is not counted as differing and
        is not part of M; those are shown as a separate count. Independents and members of other parties are
        compared with the party they caucus with (as recorded in congress-legislators) or, where none is
        recorded, with the party's side they voted with more often in that chamber and Congress (a tie goes to the
        Democratic side). The list is the same for every member and is computed in the database, once per member and Congress.
      </p>

      <h2>Missed-vote rate</h2>
      <p>
        The share of roll calls held in the member's chamber while they served where the clerk recorded
        them as "Not Voting." Absences can have many causes, including illness, family matters and
        campaigning; the records don't say which.
      </p>

      <h2>Chamber medians</h2>
      <p>
        Shown for context: half of the chamber's members are above the median and half below.
        Members with fewer than 50 roll calls in a Congress are left out. Delegates and the Resident
        Commissioner can vote only on certain amendment votes, so their figures are not compared
        with the chamber.
      </p>

      <h2 id="medians">Chamber medians on member pages</h2>
      <p>
        Each figure under "At a glance" on a member page shows the <strong>median</strong> beside it: the
        middle value among voting members of the same chamber, so half of them are above it and half below.
        Delegates and the Resident Commissioner are not counted and their pages show no medians, because they
        can't vote on most questions. A member with nothing on record for a figure counts as zero.
      </p>
      <ul>
        <li><strong>Roll calls voted on and party-split votes:</strong> members of the chamber in that Congress with at least 50 roll calls, as described above.</li>
        <li><strong>Bills introduced and bills that became law:</strong> members who held a seat in that chamber for at least 180 days of that Congress (counted to today while it is in session). The chamber is the bill's chamber.</li>
        <li><strong>Time in Congress and stock transactions:</strong> members serving today, by their current chamber. Time counts every term in either chamber up to today. Transactions are those reported since 2023.</li>
        <li><strong>Money raised and gifts of $200 or less:</strong> the same cycle and medians as the <Link to="/money">campaign money table</Link>. The small-gift share is of all money raised.</li>
      </ul>
      <p>The bill, time and stock medians are rebuilt every morning from the site's database (<code>public/data/member-medians.json</code>).</p>

      <h2 id="cosponsorship">Working across party lines</h2>
      <p>
        Cosponsoring a bill is a public statement of support, and members often cosponsor bills from
        the other party. Two figures are shown, per Congress:
      </p>
      <ul className="plain">
        <li><strong>Cross-party cosponsorship:</strong> of the bills a member cosponsored, the share introduced by a member of the other party.</li>
        <li><strong>Cross-party support:</strong> of the bills a member introduced, the share that drew at least one cosponsor from the other party.</li>
      </ul>
      <p>
        Party is taken as of the date the bill was introduced (for the sponsor) or cosponsored (for the
        cosponsor); independents count with the party they caucus with. When a member changed party during
        a term, the party on that date is used, from the dates listed in the congress-legislators dataset
        (the same dates appear in the member page's list of terms and beside names on bill pages). Withdrawn cosponsorships don't
        count. Rates aren't shown below 20 cosponsored or 10 introduced bills. Cosponsorship reflects
        support for introducing a bill, not how a member later votes on it.
      </p>

      <h2 id="bill-groups">How long lists of bills are grouped</h2>
      <p>
        On some days dozens of bills are signed or sent to the President at once. We group them by a fixed rule, the same
        for every bill, sponsor and party. First come bills that passed with a recorded vote in at least one chamber, then
        bills that passed without one (by voice vote, or because no one objected). Last come bills whose title starts
        "To designate", "To name" or "To redesignate", mints a commemorative coin, awards a Congressional Gold Medal, or
        appoints a citizen member of the Smithsonian's board. Inside each group the order is alphabetical. The groups say
        how a bill passed and what its title says. They don't say how much it matters. A few naming bills have other
        titles and stay in the first two groups.
      </p>
      <p>
        Sometimes a bill's text is replaced late, and it becomes a bill about something else. When the official summary
        describes the introduced or reported text, and a later version has more than twice as many words and over 200
        more, we withhold our AI summary until the official summary catches up, and say the text was replaced.
      </p>

      <h2 id="home-lead">The first item on the home page</h2>
      <p>
        No one chooses the large first item under "What just happened". It comes from the latest day with an entry. If
        that day has several, the one furthest along this list goes first: a bill that became law, a vote to override a
        veto, a veto, a Supreme Court decision, a vote on passing a bill, any other final vote. Ties go to the entry with
        more bills, then to the later one. The rule is the same for every bill, member and party. In a day's list of
        bills, the first ones shown follow the grouping rule above: bills with a recorded vote first, in alphabetical
        order.
      </p>

      <h2 id="earlier-text">Votes on an earlier text</h2>
      <p>
        One bill number can carry two different bills. The House passed H.R. 6703 in December 2025 as the Lower Health Care
        Premiums for All Americans Act. A year later the Senate replaced its text with the America the Beautiful Act. When
        the other chamber's amendment is dated after a vote (GovInfo's "Engrossed Amendment" versions), we don't count that
        vote as a vote on the bill as it reads now. We show the clerk's own words for what was voted on, and say when the
        text changed. The House often agrees to the Senate's text through a separate resolution (H.Res.). When the
        clerk's title says so, we count that as the House's vote. For H.R. 6703 it was 408–15.
      </p>

      <h2 id="member-congress">A member's Congress on one page</h2>
      <p>
        For each law we show the member's latest successful final vote on it. That includes votes agreeing to the other
        chamber's version. Votes on <a href="#earlier-text">an earlier text</a> are left out. A law with no recorded vote
        in the member's chamber, or passed while they weren't in office, isn't listed. Introduced bills are those the
        member sponsored, counted by the furthest step in the record. The rules are the same for every member.
      </p>

      <h2 id="congress-summary">What a Congress did</h2>
      <p>
        The <a href="/congress/119">Congress page</a> counts bills and joint resolutions, the kinds that can become law.
        Simple and concurrent resolutions are left out, so its totals are lower than the count on the Bills page. "Recorded
        vote" means the House Clerk or the Senate published each member's position on passing the bill, accepting the other
        chamber's changes, or overriding a veto. Subjects are the one policy area the Congressional Research Service gives
        each bill. Time to become law runs from the day that bill number was introduced. The counts are rebuilt twice a day,
        and for two months after a Congress ends.
      </p>

      <h2 id="new-congress">Who is in the new Congress</h2>
      <p>
        <a href="/new-congress">The page on the 120th Congress</a> uses official lists only. House names and parties are the House
        Clerk's Unofficial List of Members. Our count must match the totals the Clerk prints, or we don't publish it. No single
        official list names all 100 senators before January 3. Seats not on the 2026 ballot show the senator now serving,
        from senate.gov. New senators come from the Senate Daily Press Gallery's list, with the party the House Clerk's list
        of nominees gives. For re-elected senators we read each state's own results. The senator now serving must have the most votes there.
        Where we can't read a state's result, the seat has no name, and the page says so. We don't use news projections. "Arriving" means not
        serving in that chamber in late December 2026, so it includes former members who are coming back. "Leaving" is the
        reverse. From January 3, each name is replaced by the holder in our member record once the new term appears there.
      </p>

      <h2 id="missed-votes">Missed votes</h2>
      <p>
        The <a href="/missed-votes">Missed votes</a> page lists every member of a chamber who served in the current
        Congress (or, for California, the current session). A missed vote is a roll call held while the member served
        on which the clerk recorded no position ("Not Voting" in the House, no vote in the Senate; "not voting" or
        absent in California). "Present" counts as voting. The share is missed votes divided by roll calls held while
        the member served, so a member who joined late is not counted for votes before they arrived. The page opens in
        alphabetical order; sorting by count or share is the reader's choice. The median is the middle member of the
        same list. The record does not give reasons for absences, and the page doesn't either.
      </p>

      <h2 id="vote-types">Vote types</h2>
      <p>
        Many roll calls are about procedure rather than a bill itself, and a "no" on a procedural
        vote is not a "no" on the bill. Each vote is labeled from the clerk's own wording:
      </p>
      <ul className="plain">
        <li><strong>Final passage:</strong> whether to pass a bill or resolution, or accept the other chamber's version. "Two-thirds" marks House votes under expedited rules, which need two-thirds to pass.</li>
        <li><strong>Veto override:</strong> whether to pass a bill over the President's veto. Needs two-thirds.</li>
        <li><strong>Confirmation:</strong> whether the Senate confirms a nominee.</li>
        <li><strong>Cloture:</strong> whether the Senate ends debate. Needs 60 votes for most bills and a simple majority for nominations.</li>
        <li><strong>Amendment:</strong> whether to change a bill's text.</li>
        <li><strong>Procedural:</strong> how the chamber proceeds, such as taking up a bill, setting it aside (tabling), sending it back to committee, waiving a budget rule, or adopting a House "rule" that sets the terms of debate for another bill.</li>
      </ul>
      <p>"Final votes only" on a member page shows final passage, veto overrides and confirmations.</p>

      <h2 id="final-votes">Latest final votes</h2>
      <p>
        The "Latest final votes" card at the top of each member page lists the member's five most recent votes on
        final passage or adoption in the current Congress, newest first, each with its date, the one-sentence
        description of what a Yes vote was for (see below), the member's recorded position, the result and tally as
        the clerk recorded them, and a link to the clerk's own roll call. A roll call counts when the clerk's own
        wording of the question puts it under "Final passage" above: passing a bill or resolution, agreeing to the
        other chamber's version, adopting a resolution, passing a bill under suspension of the rules, or
        overriding a veto. Confirmations, cloture, amendments, House rules for debate, motions and Speaker
        elections do not count, so the card differs from the "Final votes only" filter, which also includes
        confirmations. The rule is the same for every member, party and chamber. Votes where the member did not
        vote are shown as recorded ("Not Voting"). A member with no such vote in the current Congress gets the same
        "no final-passage votes on record" line. The card holds nothing else: no campaign money, polls or other figures.
      </p>
      <p>
        Next to each recorded position, a short phrase says what that position meant on that kind of vote,
        such as "Nay · against ending debate" or "Yea · to send it back to committee". It describes the
        procedure only, from the vote type, never what the vote would have done or why a member voted that way.
      </p>

      <h2 id="vote-sentences">What a vote decided, in one sentence</h2>
      <p>
        Each roll call starts with one sentence, such as "A Yes vote was to pass H.R. 1. It passed, 218–214,
        so it goes to the Senate." It is filled into a fixed template for that kind of vote, using only the
        clerk's official question, the official result and the measure's number; it is not written by AI and
        doesn't describe the bill's content or effects. Every vote of the same kind gets the same wording,
        whoever voted on it.
      </p>
      <p>
        A vote threshold is mentioned only where it is fixed by the rules (two-thirds to suspend the rules or
        override a veto, 60 votes for cloture on legislation, a simple majority for cloture on nominations) or
        stated in the Senate's own result. "What happens next" is mentioned only where the measure's type
        settles it, such as a House bill going to the Senate after the House passes it. If a question isn't
        one of the recognized kinds, the sentence just gives the official question and result. The clerk's own
        wording always appears beneath it, linked to the roll call.
      </p>

      <h2 id="vote-pages">Vote pages</h2>
      <p>
        Every roll call has its own page, at an address built from the vote's own four numbers: the chamber, the
        Congress, the session and the roll call number (for example <code>/vote/senate/119/2/270</code>). The page shows
        the question, description, result and required majority exactly as the House Clerk or the Senate printed
        them, the date (and the time of day, when the record gives one), the bill the vote was on with a link to it,
        the totals as printed, the tally by party, and every member's recorded position, grouped by position and then
        party with names in alphabetical order. The one-sentence "what a vote decided" line is the same fixed template
        described above. Members can be filtered by name, party, state and position, and the members shown can be
        downloaded as a spreadsheet. The party and state next to a name are the clerk's, as of the vote. Links lead
        to the Clerk's or senate.gov's own page for the vote and to the data file (XML) this site reads.
      </p>
      <p>
        When most Democrats and most Republicans who voted took opposite sides (the party-split rule above), the page
        says so in one line with both parties' counts. It never names members who voted differently from their party.
        Nothing is highlighted.
      </p>
      <p>
        <strong>Not covered:</strong> votes taken by voice, by unanimous consent or in committee are not roll calls
        and have no page; neither the House Clerk nor the Senate publishes them member by member. Roll calls before
        the 118th Congress (2023) are not included. If the clerk's time of day is missing the page shows only the date.
        Data is refreshed twice a day; a vote can appear a few hours after it is taken, and the clerk can correct a
        record afterwards.
      </p>
      <p>
        <strong>Cite this page.</strong> Member, bill and vote pages have a "Cite this page" button that copies one line:
        the page's title, "Civic Atlas", its address and "data as of" the time the data behind it was last refreshed
        (Washington time). It does not link to any archive service.
      </p>

      <h2 id="votes-search">All roll call votes (search)</h2>
      <p>
        The votes page lists every House and Senate roll call since January 2023, newest first, 50 at a time. It
        can be narrowed by chamber, Congress, a range of dates (the day of the vote in Washington, both ends
        included), result, policy area, and words. Words must all appear in the clerk's question or description, the
        measure's name as the clerk printed it, or the title of the bill the vote was on. The result filter groups the
        clerk's own words by the same rule as the one-sentence line: "Passed", "Agreed to", "Confirmed" and similar on
        one side, "Failed", "Rejected" and similar on the other; results that are neither (for example a verdict of
        "Guilty") appear only when no result is chosen. The policy area is the Library of Congress's term for the
        bill; votes with no bill (nominations, procedure, Speaker elections) have none and drop out when an area is
        chosen. Each row links to its vote page. The spreadsheet contains the rows loaded on screen.
      </p>

      <h2 id="member-on-bill">Everything one member did on one bill</h2>
      <p>
        A member's page for one bill (reached from a vote on their votes page, from the sponsor and cosponsor lists and
        the votes list on a bill's page, or by searching a name and a bill number together, such as "Schiff S.J.Res.
        221") is one list in date order, oldest first. The same template is built for every member from the same
        records: the bill's introduction, its committee referral and report dates (first date in the Library of Congress's
        record); whether the member sponsored it, when they became a cosponsor and, if so, when they withdrew; their floor
        remarks on it, with a link to the Congressional Record (the same remarks as "Their words and their votes": the
        119th Congress on, in the debate before a vote to pass the bill, 100 words or more); and every roll call on the
        bill, including amendments and procedural motions, with the member's recorded position and a link to that vote's
        page. Rows about the bill itself are marked "The bill"; the member's own rows are marked "This member". Rows
        on the same day are listed in a fixed order. Nothing is summarized, and no row says whether one record fits another.
      </p>
      <p>
        <strong>Not in this record:</strong> voice votes and committee votes are not recorded by name, so they cannot
        appear; the page says so on every member's list. A roll call on the bill in which the member has no recorded
        position (it was in the other chamber or outside their time in office) is counted in a note but not listed. A
        member with no rows of their own has nothing in these records on that bill; that is not a statement about
        what they did elsewhere.
      </p>

      <h2 id="vote-issues">Votes by issue</h2>
      <p>
        Each bill gets one policy area from the Library of Congress (for example "Health" or "Immigration"),
        chosen by its legislative analysts. A vote takes the policy area of the bill it was on, including
        votes on amendments, procedural motions and rules for that bill, so the vote-type label matters when
        reading them. A broad bill, such as a budget or a large package, still gets one policy area, so its
        votes appear under that one issue only. A House "rule" that sets the terms of debate for a bill
        is a separate resolution with its own policy area, usually "Congress".
      </p>
      <p>
        Votes on nominations are grouped as "Nominations". Votes with no bill or nominee, such as electing
        the Speaker or motions about chamber procedure, are grouped as "Other votes".
      </p>

      <h2 id="topics">Topics</h2>
      <p>
        The <a href="/topics">Topics page</a> gives each Library of Congress policy area an everyday name. The official name
        is on the topic's own page and in the comparison table. Topics are listed alphabetically by the name shown; the
        reader can switch to most laws first. A tile's bar is its share of all the laws that Congress made.
        The law named on it is the newest one; if several became law that day, the first alphabetically. Laws that only
        name something, or make a coin or medal (see <a href="#bill-groups">the rule</a>), are counted but named only when
        there is no other. The Congress page's subject chart leaves those laws out, so its numbers can be lower. A bill the
        Library hasn't given a policy area yet isn't in any topic.
      </p>
      <p>
        A topic's own page lists its laws, newest first. "Passed one chamber, not the other" counts bills and joint
        resolutions with a passage date in only one chamber; the same idea may have become law inside another bill, which
        this list doesn't show. Simple and concurrent resolutions, which can't become law, are listed apart. The votes are
        the roll calls on final passage (see <a href="#final-votes">which count</a>), including ones that failed. Votes on
        <a href="#earlier-text">an earlier text</a> are left out and counted in a note. When the House agreed to the Senate's
        text through a resolution, that vote is listed under the bill's topic.
      </p>

      <h2 id="issues">Issues you care about</h2>
      <p>
        The issues page uses everyday names, such as "Jobs and pay", for the Library of Congress policy areas
        described above. Each name stands for one or two official policy areas (for example, "Environment and
        energy" covers "Environmental Protection" and "Energy"), and the page shows which ones under each issue.
        Policy areas without an everyday name are listed under "More topics" with their official names. The
        names describe a subject only; they don't say what a bill on it would do.
      </p>
      <p>
        The one-line counts come from the official records, for the last 30 days. A bill counts as having moved
        if a step on its track happened in those days: reported by a committee, a vote in the House or Senate
        (passed or failed), sent to the President, signed into law or vetoed. Being introduced isn't counted.
        Roll-call votes are recorded votes on bills in those policy areas, as described above. Bills the Library
        of Congress hasn't yet assigned a policy area aren't in any issue. If you looked up your address on this
        device, each vote also shows how your members of Congress voted, as the clerk recorded it. Your picks are
        saved on your device only.
      </p>

      <h2 id="text-versions">What changed between bill versions</h2>
      <p>
        Each time a bill moves a step, the Government Publishing Office prints a new official version. For each
        version, we compare its full text with the version before it, section by section. A section is matched by its
        heading inside its title; when a title is renamed, sections with a heading found once in each version are still
        matched. A section counts as changed when any of its words differ (spacing and quote styles are ignored), so a
        one-word fix and a full rewrite both count as one changed section. Section numbers are left out, because
        renumbering changes nothing. A renamed section counts as one removed and one added. Text quoted into existing
        law belongs to the section that quotes it. Text a committee struck is left out, as it is no longer part of the bill.
      </p>
      <p>
        An "engrossed amendment" lists only the changes the second chamber made, so it is shown but not compared; the
        enrolled version, which has the final text, is compared with the version before the amendment. The comparison
        is computed, not written by anyone, and it says where the text changed, not what a change does.
      </p>

      <h2 id="record">A member's record by date</h2>
      <p>
        "Record by date" on each member page lists, newest first: roll-call votes with the member's
        recorded position and the clerk's wording of the question and result; bills the member introduced;
        the member's bills that became law; and stock trades the member reported, with the date the report
        was filed. "Main events" shows final-passage and confirmation votes; "Every roll call" adds
        amendments and procedural votes. Every member's record uses the same entries in the same words,
        and each links to its source.
      </p>

      <h2 id="bill-parts">Every part of a bill</h2>
      <p>
        A bill's page lists every title and section of its newest official text from GovInfo, in order, with
        each section's own heading and its length in words, and opens any section's text in place. The search
        shows which sections mention a word. Headings and text are the bill's own, in English. A public law's
        text is read from the enrolled bill, which has the same words.
      </p>

      <h2 id="section-summaries">AI summaries of bill sections</h2>
      <p>
        Some sections carry a short plain-language summary, labeled "AI-generated summary," with the section's
        official text one tap away. The text is the record; the summary is a reading aid. The Congressional
        Research Service's summary, where one exists, stays near the top of the bill's page.
      </p>
      <p>
        Summaries are written ahead of time by Anthropic's Claude Haiku model from the section's text alone, with
        the same written instructions for every bill: say what the section does, who must or may do what,
        amounts and dates as printed; add no background; never describe purpose, effect, or who gains or loses
        unless the text says so; use no words that judge. Each summary is then checked by a second request that
        compares it with the text and lists any statement the text doesn't support. A flagged summary is
        rewritten once with those problems named and checked again; if it still fails, it is not shown. Sections
        under 40 words and tables of contents are not summarized. A summary belongs to one version of the text,
        so a new version gets new summaries. Spanish summaries are written with the English ones and checked
        against them.
      </p>

      <h2 id="bill-summaries">AI plain-language summaries of bills</h2>
      <p>
        Where the Congressional Research Service (CRS) has published a summary of a bill, the site may also show a
        short version: one sentence on what the bill does and, when it does several distinct things, up to four
        short points. It appears as "In short" on the bill's page, on the quiz, and as one line under the official
        title in lists, always marked as written by AI, with the CRS summary and the official text one tap away.
        Official titles are shown as published.
      </p>
      <p>
        These are written ahead of time by Anthropic's Claude Haiku model from the CRS summary alone (the latest
        version CRS has published), with the same written instructions for every bill: plain words at about an
        8th-grade reading level; who must or may do what, amounts and dates as the CRS summary states them; no
        section numbers or legal citations; no background or outside facts; never purpose, intent, effect, cost,
        or who gains or loses unless the CRS summary itself reports it; no words that judge. A second request then
        compares each one with the CRS summary and lists any added fact, any omission that changes the meaning,
        any statement of intent or impact, any judging word, and any legal citation. A flagged summary is rewritten
        once with those problems named and checked again; if it still fails, it is not shown. Only summaries that
        pass are shown. Spanish versions are written with the English ones and checked against them.
      </p>
      <p>
        Each summary is tied to the exact CRS text it was written from. When CRS publishes a new summary (for
        example, after a bill passes a chamber), the old short version is no longer shown and a new one is written
        and checked. Bills without a CRS summary don't get one. Covered: bills with a roll-call vote, bills that
        became law, and bills on This week, from the 118th Congress (2023) on.
      </p>

      <h2 id="simple-summaries">"Explain it simply"</h2>
      <p>
        Where a bill has a short AI summary, it may also have a simpler version: two or three short sentences in
        everyday words, at about a 5th-grade reading level. The "Explain it simply" button under the summary, on the
        bill's page and on the quiz, swaps it in place of the summary, and "Show the full summary" swaps back. It is
        labeled "Simpler AI summary", with the CRS summary and the official text one tap away.
      </p>
      <p>
        It is written separately, by the same Claude Haiku model, from the same CRS summary (not from the short
        summary), with the same written instructions for every bill: the main things the bill does, in order; who
        must or may do what, keeping "must" and "may" as CRS has them; figures, dates and names exactly as CRS states
        them; no jargon, legal terms or citations; no analogies, comparisons or examples, because they can change
        the meaning or carry an opinion; and, as with the short summary, never purpose, intent, effect, cost or who
        gains or loses unless CRS reports it, and no words that judge. A second request checks it against the CRS
        summary. It may leave out minor details, but every statement must be true to the CRS summary: the check lists
        any fact that differs or was added, any change in who does what or between "must" and "may", any dropped
        condition that makes a statement untrue, any analogy or comparison, any statement of intent or impact, any
        judging word and any citation, and whether the Spanish says the same as the English. A flagged version is
        rewritten once and checked again; if it still fails, it is not shown. Only versions that pass are shown, and,
        like the short summary, only while they match the CRS summary on the page. Only bills with a published short
        summary get one, the quiz's bills first.
      </p>

      <h2 id="floor-statements">What each side said on the floor</h2>
      <p>
        For each recorded vote to pass a bill or a joint or concurrent resolution (or to concur in the other
        chamber's version, or to override a veto), the bill's page shows one opening statement per party from the
        debate before that vote, taken from the Congressional Record as the Government Publishing Office publishes
        it on GovInfo. Each statement appears in full, as printed, with a link to its page of the Record. Members
        may revise their remarks before the Record is printed, and some statements in the Record were submitted
        rather than spoken; the Record is shown as published. Covered: the 119th Congress on.
      </p>
      <p>
        <strong>Which statement.</strong> The same rule picks the statement for every party, and nothing about a
        statement's content, tone or length beyond the minimum below enters the choice.
      </p>
      <ul>
        <li>
          <strong>House:</strong> the debate is the Record article in which the measure is called up or moved and
          the chair says who "will control" the debate time, on the day of the vote or up to 14 days before. The
          members named in the chair's first such sentence are the floor managers (usually the chair and ranking
          member of the committee). For a party with a floor manager, the statement is that manager's first
          statement in the debate. For a party without one, it is the first statement in the debate by a member of
          that party.
        </li>
        <li>
          <strong>Senate:</strong> the debate is every part of the Senate's pages about the measure from 30 days
          before the vote (or from the day after an earlier Senate vote to pass it) up to the roll call. A part is
          about the measure when its heading names the measure (by number, by its title, or by words from its
          title) or when the speaker's opening words cite or name it. The statement is the first one in that debate
          by a member of the party.
        </li>
        <li>
          A statement is a speaker's turn with at least 100 words besides the form of address and procedure
          (yielding time, requests for unanimous consent, motions, quorum calls, announcements of absences).
        </li>
        <li>
          <strong>Sides.</strong> Democrats and Republicans always appear; if no member of one of them made a
          statement, the page says so, with the date of the debate. A speaker's party is the letter the Record's
          official metadata (GovInfo) gives them. Independents appear under their own label, Independent, not
          under the party they caucus with (the Record does not print caucus membership), and only in a debate
          where an Independent made a statement.
        </li>
        <li>
          The sides appear in the same order everywhere: alphabetical by party letter (D, I, R).
        </li>
      </ul>
      <p>
        The Record only counts a statement as about the measure if the Record itself ties it to the measure, so a
        speech that discusses a measure without naming it may be missed; in that case the page says no member of
        that party made a statement. Statements are read automatically from the Record's text; to report an error,
        use the link on any page.
      </p>
      <p>
        <strong>AI summaries.</strong> Each statement may also have a two- or three-sentence summary, in English and
        Spanish, written ahead of time by Anthropic's Claude Haiku model from the statement alone, with the same
        written instructions for every statement. The model is not told the speaker's party. Every sentence is
        attributed to the speaker with the word "said" ("Rep. Lee said the bill would..."): a summary reports what
        the speaker said, not what the site thinks is true. Words of the speaker's that characterize something are
        in quotation marks; numbers are kept as the speaker stated them; nothing is added; the summary never says
        whether a claim is true and never describes a speaker's motive or tone; only what the speaker said about
        this measure is reported, and remarks about other people, other subjects and procedure are left out. Besides
        the second request described next, a fixed program checks every summary in both languages: each sentence
        must start "Rep. [name] said" (or "Sen. [name] said") or "[name] also said", no other reporting verb ("urged", "claimed",
        "called it") may be used, and a fixed list of characterizing terms (such as "illegal aliens",
        "undocumented", "extreme", "class warfare", "tax cuts for the rich", "common-sense") may appear only inside
        quotation marks as the speaker's words. The list is the same for every speaker. A second request compares each summary with the statement; a flagged summary is
        rewritten once and checked again, and if it still fails it is not shown (the full statement still is). Each
        summary is labeled as written by AI and sits next to the full statement. Summaries for a debate are shown only
        when every party's statement in it has one that passed; otherwise the page shows the full statements only, so
        no side is easier to read than another.
      </p>

      <h2 id="words-and-votes">Their words and their votes</h2>
      <p>
        A member's page lists each bill the member spoke about on the House or Senate floor, newest first, with the
        date and a link to each of their remarks in the Congressional Record, and next to it their own recorded
        votes to pass that bill, with dates. It lines up dated records only: the site does not judge whether a
        member's remarks and votes are consistent, and does not describe any vote as a change of position. Readers
        can follow the links and decide for themselves. Covered: the 119th Congress on.
      </p>
      <ul>
        <li>
          <strong>Which remarks.</strong> The debates read are the same ones the opening statements above come from:
          the debate before each recorded vote to pass a bill or a joint or concurrent resolution (passage, passage
          under suspension of the rules, adoption, concurring in the other chamber's version, a veto override, or a
          conference report). Every member's turns in those debates are listed when the turn is about the measure (by
          the same tests as above) and has at least 100 words besides the form of address and procedure, the same
          minimum as for opening statements. Shorter, procedural turns (yielding time, unanimous consent requests,
          motions) are left out. The rule is the same for every member and party; nothing about a remark's content
          or tone enters it.
        </li>
        <li>
          <strong>What is shown.</strong> For each remark: the date, the chamber, the Record page with a link, its
          length, and its opening words (about 300 characters) as printed. No summaries are written for these
          remarks. A bill appears only when the member spoke on it; a member who did not speak on a bill has no
          entry for it, and nothing is said about that.
        </li>
        <li>
          <strong>Which votes.</strong> Next to each bill, the member's recorded positions on the votes to pass it
          (the same kinds of votes listed above), oldest first, as the House Clerk and Senate recorded them. When a
          member voted more than once (for example, on House passage and again on a conference report), each vote is
          a separate dated row.
        </li>
        <li>
          <strong>Limits.</strong> The Record counts a remark as about a measure only if the Record itself ties it
          to the measure, so a speech that discusses a bill without naming it may be missed, especially in the
          Senate, where speeches on a bill can be spread over several days and sections. Remarks made in other
          debates, in committee, or outside Congress are not included. Members may revise their remarks before the
          Record is printed, and some remarks were submitted rather than spoken; the Record is shown as published.
        </li>
      </ul>
      <p>
        On a bill's page, the <strong>Votes</strong> list can add one member's recorded position to each floor roll
        call, one line per vote (the visitor's own representatives from their last address lookup are offered first;
        any member can be picked). When a bill has more than 12 roll calls, the list opens on the votes to pass it and
        one tap shows every roll call. Committee votes and votes taken by voice are not included: there is no
        member-by-member roll-call record of them in the House Clerk and Senate data this site uses.
      </p>

      <h2 id="terms">Tap-to-define words</h2>
      <p>
        In the AI summaries, in the CRS summary on a bill's page and on the quiz, and in a bill's roll-call questions,
        some legislative terms (such as cloture, appropriations or joint resolution) have a dotted underline. Tapping
        one opens its definition from the <Link to="/glossary">glossary</Link>, the first time it appears in each
        summary or question. The words stay as published; only the definition is added. The definitions describe
        the procedure only and follow the Congress.gov and Senate glossaries in plain words.
      </p>

      <h2 id="offices">What each office does</h2>
      <p>
        Every official's card, and the top of each member's and state official's page, has one plain line saying
        what the office does, with an (i) for how many there are, the term, how they're chosen and what they decide.
        The same text fills the <Link to="/who-does-what">Who does what</Link> page. Each office's text is written
        once and lists the sources it was checked against: the U.S. Constitution (checked against the National
        Archives transcript), the U.S. Code and the House rules on govinfo.gov; for California, the Assembly Chief
        Clerk's printing of the state constitution and its handbook "California's Legislature", the Secretary of
        State's 2026 qualifications documents, and the Attorney General's and Board of Equalization's own pages; for
        Orange County and Los Alamitos, each office's own website. The Legislature's code site (leginfo) refuses
        automated requests, so it isn't linked as a source. Where a fact isn't stated in a source we checked, it's
        left out. For states other than California, the text uses wording that holds in every state and links to that
        state's legislature; numbers and terms aren't given until they're checked.
      </p>

      <h2 id="constitution">The Constitution page</h2>
      <p>
        The <Link to="/constitution">Constitution page</Link> shows the full text, split into the Preamble, each
        section of Articles I to VII and each of the 27 amendments. The words are the National Archives
        transcriptions of the Constitution, the Bill of Rights and Amendments XI to XXVII, with their original
        spelling, capitalization and punctuation (such as "defence" and "chuse"); clauses are numbered where a
        section has more than one paragraph. Ratification dates are the ones the National Archives gives. Where a
        later amendment changed words of an earlier part, the page marks those words and names the amendment
        exactly as the National Archives marks them, and says nothing about what the change means.
      </p>
      <p>
        Each part has an AI summary of what its words say and a simpler "Explain it simply" version, in English and
        Spanish, written once by Claude Haiku with the same written instructions for every part: who must, may or may
        not do what, as the text says it ("shall" stays "must"); the text's own numbers and groups; every item of a
        list or none; and no purpose, importance, history, court readings, present-day examples, analogies or
        judging words. For an amendment that changed earlier text, the summary may say what it changed, using only
        the words of both parts. A second request checks each one against the verbatim text and lists anything the
        text doesn't support; a flagged summary is rewritten once and checked again, and if it still fails it is not
        shown. Only summaries that pass are shown, and only while the text they were written from is unchanged.
        A part without one shows its original text open. How courts have interpreted each part is left to the
        Constitution Annotated (Library of Congress), linked from every part.
      </p>

      <h2 id="court">Supreme Court rulings</h2>
      <p>
        <Link to="/court">Supreme Court rulings</Link> lists every opinion on the Court's own opinion lists
        (supremecourt.gov, "Opinions of the Court") from October Term 2023 on: decisions in argued cases and the Court's
        per curiam (unsigned) opinions, including those on emergency applications. Orders lists and orders without an
        opinion are not included. A job reads each list and each opinion PDF from supremecourt.gov every day while the
        Court is releasing opinions (October through early July) and once a week otherwise, one request a second as the
        site asks. When the Court replaces a slip opinion with its preliminary print or the bound volume, the page is read
        again from the new file. The preliminary prints' PDFs store the letters "fi" and "fl" as a single character
        that ordinary text readers turn into a bare "f"; we read those characters by their names in the PDF's fonts, so
        the text is exactly as printed.
      </p>
      <p>
        <strong>The syllabus.</strong> Each opinion begins with a syllabus: a summary of the case and the decision written
        by the Court's Reporter of Decisions. It is not part of the opinion of the Court and has no legal force; it is
        public domain. The case page shows it, as printed, in a closed panel.
      </p>
      <p>
        <strong>Who wrote and who joined.</strong> At the end of the syllabus the Court prints one line naming who
        delivered the opinion of the Court, who joined it (in full or in part), and who filed each concurring and
        dissenting opinion and who joined those. We store that line verbatim and read each justice's position from it
        by fixed rules, the same for every justice: <em>joined the Court's opinion</em> (wrote or joined it, in full or in
        part); <em>joined and concurred</em> (also wrote or joined a concurrence); <em>concurred in the judgment only</em>
        (agreed with the result without joining the Court's opinion); <em>dissented in part</em> (wrote or joined an
        opinion dissenting in part); <em>dissented</em>; <em>took no part</em>. A per curiam opinion has no such line, so
        positions come from the headings the Court prints on each separate opinion and from noted votes ("Justice X would
        deny the application"); every justice who sat and is not shown writing or joining a dissent or a concurrence in
        the judgment only is counted as joining the per curiam. If any part of the line can't be read by these rules (a
        name that isn't a justice who sat, a justice left out, a form of words the rules don't know), or the opinions
        it names don't match the headings in the text, the case shows the line as printed and no positions, and it is
        left out of every count, instead of guessing. The vote shown ("6–3") counts justices on the side of the Court's
        judgment and those who dissented in whole or in part; partial dissents are noted beside it. In cases decided
        together, a justice may take part in one and not another; the position's note says so, as the line does.
      </p>
      <p>
        <strong>Plain-language summary of the case.</strong> Written once by Claude Haiku from the syllabus (or, for a
        per curiam opinion without one, from the opinion), in English and Spanish, in four parts: the question, what the
        Court decided, the Court's reasoning as its opinion states it, and what happens next for the case (for example,
        "reversed and remanded" explained in plain words). It never describes effects on people or policy, names no
        justice, gives no vote, and uses no rating or ideological words. A second request checks it against the syllabus
        and a program checks its wording; a flagged summary is rewritten once and checked again, and if it still fails
        it is not shown. It is shown only while the syllabus it was written from is unchanged.
      </p>
      <p>
        <strong>Summary of each opinion.</strong> Each opinion in a case, the Court's and every concurrence and dissent,
        gets its own short summary from that opinion's own text: 2 to 4 sentences, 50 to 110 words for every opinion,
        attributed to its author ("Justice X wrote that…", "X also wrote that…"; "wrote" is the only verb), with the
        opinion's own characterizing words in quotation marks, and nothing about other justices or their opinions. The
        same instructions are used for every opinion and every justice; a program refuses other reporting verbs, rating
        words, ideological and party labels, and any other justice's name. Same check and rewrite flow as above. A case page shows these summaries only when every opinion in the case has one that passed, so one side's opinion is never summarized while another's is not.
      </p>
      <p>
        <strong>Each justice's record.</strong> For each justice, counts of the opinions they wrote (by kind) and of each
        position they took, each count linking to its cases. Per curiam opinions are unsigned and are not counted as
        written by anyone. There are no scores, rankings or labels. Next to each justice's name, the page gives the
        President who nominated them, as /government does.
      </p>
      <p>
        <strong>Constitution links.</strong> A case links to a part of <Link to="/constitution">the Constitution page</Link>
        when its syllabus names that part: an amendment by name ("Fourteenth Amendment") or an article with a section
        ("Art. I, § 8"). This is a cross-reference by name, not a reading of what the case decided about that part.
        The Court publishes no subject tags for its cases, so there is no topic filter.
      </p>

      <h2 id="bill-list">The bills list: stages and order</h2>
      <p>
        The Bills page lists bills and resolutions whose latest action falls in the chosen dates (the last 30 days unless
        you pick another range, or the whole Congress). Each one is placed in a single group by the furthest milestone
        dated in its record, using the same dates as the track on a bill page (see "Where a bill stands" below): became
        law; vetoed; sent to the President; passed both chambers (not yet sent to the President); passed the Senate but
        not the House; passed the House but not the Senate; voted down (a chamber voted on it and it passed neither); reported by a
        committee; introduced only. Groups are shown
        in that order, furthest along first, and within a group the most recent latest action comes first, then the lower
        bill number. A simple resolution needs only its own chamber, so one agreed to is listed under the chamber that
        agreed to it. A failed vote moves a bill to "Voted down" only when it hasn't passed either chamber; a bill that
        passed one chamber stays under that chamber, and its own page shows the failed vote. "Introduced only"
        starts closed because it holds most bills. Searching the page looks at every Congress since 2023 and sets the
        date, stage and topic choices aside.
      </p>

      <h2 id="bill-titles">Bill titles, other names and acronyms</h2>
      <p>
        GovInfo Bill Status lists every title a bill has carried, each with its type as published: the official title as
        introduced and as amended by each chamber; short titles as introduced, reported, passed by each chamber and
        enacted; short titles "for portions of this bill" (the names of parts of a larger bill); popular titles assigned by
        the Library of Congress; and the display title Congress.gov shows. We store them all, as published, and search
        reads every one, so a bill can be found by any of its names. A bill page shows its other short and popular titles
        under the heading as "Also known as".
      </p>
      <p>
        A bill's heading, and its name in every list, is the name Congress.gov currently uses: its display title when that
        is a name, and not just one of the bill's official titles; otherwise the short title stored when the bill was
        introduced; otherwise the official title. The introduced short title and the official title stay stored as
        published, and a different introduced short title is listed under "Also known as". After the heading name on a
        bill page, the initials in parentheses (for example "BAAJA") are derived by our fixed rule below, not an
        official name. They are shown only when the heading's own title yields an acronym of three to eight letters, and
        not when the name is already short or an acronym (it starts with a word in capitals, or has three words or fewer
        besides a closing year).
      </p>
      <p>
        Search also matches acronyms, derived from the titles by one fixed rule: from each short title (not those for
        portions of a bill), each popular title, and the display title when it is a name rather than the official title,
        take the first letter of each word, skipping "a", "an", "and", "for", "in", "of", "on", "the" and "to", and
        dropping a closing year ("of 2026"). Each title gives two acronyms: with "Act" and without it. Only acronyms of
        three letters or more are kept. So the Bipartisan American Affordability and Jobs Act of 2026 can be found as
        "BAAJA", and the One Big Beautiful Bill Act as "OBBBA". When typed text is exactly one of a bill's acronyms, that
        bill comes first. Nicknames used by news outlets or campaigns are not added by hand; only titles in the
        official record are used.
      </p>

      <h2 id="bill-extras">Cost estimates, committee reports and related bills</h2>
      <p>
        Three lines on a bill page come from the bill's GovInfo Bill Status file, the same file the rest of the bill record
        is read from, and are the same for every bill. <strong>CBO cost estimate:</strong> every Congressional Budget Office
        publication the file lists for the bill, with CBO's own title, the date CBO published it (the file gives a time in
        UTC; we show the date in Washington) and a link to cbo.gov. A bill can have several (for example one for the
        version a committee reported and another for the version a chamber passed); each is listed, and CBO's own
        description of which version it covers is shown under it. We show no dollar figure: read it at the link.
        "No CBO cost estimate on file" means the bill's file lists none. It does not mean the bill costs nothing: CBO
        mostly estimates bills a committee has reported, so most bills have none, whatever they would cost.
      </p>
      <p>
        <strong>Committee report:</strong> the report citation exactly as the file prints it (for example "H. Rept.
        119-106,Book 1"; some bills have several). The file gives no date or link, so the link is built from the
        chamber, the Congress and the report number in the citation, and goes to that report on Congress.gov. The date
        is the report's issue date from the Congress.gov committee report records, shown when it has been looked up. A bill
        with no committee report listed shows "No committee report on file", which says only that the file lists none.
      </p>
      <p>
        <strong>Related bills:</strong> every bill the file lists as related, in the file's order, with the relationship
        label exactly as printed ("Identical bill", "Related bill", "Procedurally related", "Public law contains the
        text", and so on; the file prints some labels in more than one spelling and we keep each as printed). The labels
        are assigned by the Congressional Research Service, the House or the Government Publishing Office, not by us.
        Bills are not grouped or ranked, and a label says only how the record relates the two bills; it does not say that
        they take the same position, that one replaced the other, or how any member voted. A related bill is listed on the
        page of the bill whose file names it; the other bill's page lists it only if its own file does. Related bills from
        another Congress link to Congress.gov.
      </p>
      <p>
        Until the first full read of the bill files has finished, a bill page says these lines are not loaded yet rather than
        "none on file". The record is read again whenever a bill's file changes.
      </p>

      <h2 id="reconsider">Motions to reconsider</h2>
      <p>
        When a bill's Senate actions record that a senator entered a motion to reconsider a roll call, that vote's
        page says who and when, with the action as printed and a link to Senate Rule XIII, which lets only a
        senator who voted on the winning side, or didn't vote, make the motion. The name is matched to a member
        only where one senator then serving has that surname (and state, when printed). The page says nothing
        about why the motion was entered.
      </p>

      <h2 id="amendments">Amendment details on roll-call votes</h2>
      <p>
        For a roll call on an amendment, the vote's detail line shows what the chamber's clerk printed about the amendment,
        under one label, "Amendment details as printed by the clerk". The two clerks print different things. The House Clerk
        prints the amendment's author together with its designation as one text (for example "Grothman of Wisconsin Part A
        Amendment No. 316") and no statement of purpose. The Secretary of the Senate prints a statement of purpose (for
        example "In the nature of a substitute.", or "No Statement of Purpose on File" when there is none) and the
        amendment or amendments it is offered to, and no author. We show each chamber's text as printed, in the same place
        and under the same label, and add nothing: no author for a Senate amendment, no purpose for a House one, and no
        reading of what an amendment does or how a member voted on it.
      </p>
      <p>
        Because only one chamber's clerk prints the author, the site has no list of amendments offered by each member. One
        would cover the House fully and the Senate not at all, and members are treated alike or not shown. Roll calls on
        amendments are only some amendments: many are agreed to by voice or are never voted on.
      </p>

      <h2 id="committee-action">What a committee did with a bill</h2>
      <p>
        GovInfo Bill Status lists, for each committee a bill was sent to, the steps that committee took, in the clerk's
        words ("Referred To", "Hearings By", "Markup By", "Reported By", "Discharged From"). Committee and bill pages show
        those words and, before them, one plain line chosen by a fixed order, the same for every committee, chamber and
        sponsor: the furthest step in the list. Reported (including a bill the committee wrote and reported itself), then
        discharged (the bill was taken from the committee without its report), then a hearing or markup held, then letters
        exchanged with another committee, then sent there with no further step in the record. When the list holds nothing
        readable (only "Unknown"), no plain line is shown. A subcommittee's steps are listed on the subcommittee's page,
        not added to the full committee's.
      </p>
      <p>
        On a committee's page, the list of bills sent to it that passed the House or Senate starts with a count: how many
        of those bills the committee reported, out of all of them in that Congress. A bill can pass without a report from
        every committee it was sent to: another committee may report it, or the chamber may take it up directly, for
        example under suspension of the rules in the House or by unanimous consent in the Senate. The count describes the
        record; it is not a measure of a committee's or its chair's work, and committees are not ranked by it.
      </p>

      <h2 id="bill-status">Bill status: became law, adopted, moving forward, stopped, introduced</h2>
      <p>
        Every bill and resolution carries a status pill, set by fixed rules from the record's dates. Became law: it was
        enacted. Adopted: a measure that is finished without becoming a law. A simple resolution (H.Res., S.Res.) is
        adopted once its own chamber agrees to it; a concurrent resolution once both chambers do; a proposed constitutional
        amendment once both chambers pass it, since it goes to the states, not the President. Moving forward: a committee
        reported it, a chamber passed it, or it was sent to the President. A failed cloture or take-up vote doesn't
        change the status, because the vote can be held again; the bill page shows it as the latest vote, and the home
        timeline lists it the day it happens. Stopped: a chamber voted it down and hasn't
        passed it since; the President vetoed it and no override has passed; or its Congress ended before it became law.
        A veto both chambers have overridden shows as became law. Introduced: nothing has happened since it was introduced
        and referred to committee; most bills are here, so these tiles aren't shaded. On the home timeline the pill shows
        what each step did: a passing vote moves a bill forward or adopts a simple resolution, a failed vote or a veto stops
        it. The colors mark status only, never party.
      </p>
      <h2 id="what-next">What happens next (President and veto)</h2>
      <p>
        When a bill has been sent to the President or vetoed, its page shows the possible paths from there. They come
        from Article I, Section 7 of the Constitution, not from predictions. The President has ten days, not counting
        Sundays, to sign or veto. Counting starts the day after the bill is presented. A bill the President neither signs nor returns becomes law without a signature,
        unless Congress has adjourned and can't receive it (a pocket veto). A vetoed bill goes back to the chamber where
        it started, which votes first. Two-thirds of the members present and voting must agree, then two-thirds of the
        other chamber. Two-thirds is worked out from the yes and no votes on the roll call; "present" votes don't count.
        A bill not enacted when a Congress ends (Jan 3 of an odd year) dies.
      </p>
      <p>
        Milestones (sent to the President, vetoed, became law) are read from the Congress.gov API. The check is
        scheduled hourly but often starts hours late, so the home page and the week page show when it last ran. Until the Library of Congress adds its own "Vetoed by President" entry, the date of the veto
        is the date of the House or Senate floor entries on the veto message.
      </p>
      <h2 id="bill-stage">Where a bill stands</h2>
      <p>
        The track at the top of a bill page is built from the bill's official action list in GovInfo Bill Status. Each
        step is the first date the Library of Congress action code for it appears: introduced; reported by a committee
        (5000 or 14000); passed or agreed to in the House (8000) or failed there (9000); the same in the Senate (17000,
        18000); presented to the President (28000); vetoed (31000); became law (36000, only when the action says it became
        a public or private law, not just that it was signed). The committee step also shows the date the bill was
        referred, from the bill's committee list.
      </p>
      <p>
        The steps depend on the kind of measure. A simple resolution (H.Res., S.Res.) needs only its own chamber. A
        concurrent resolution needs both chambers and does not go to the President. A joint resolution whose official
        title proposes an amendment to the Constitution goes to the states after both chambers pass it; state
        ratification is not in the records we use, so that step has no date. Bills and other joint resolutions go to the
        President.
      </p>
      <p>
        Nothing is filled in by guesswork. When a later step is in the record but an earlier one's date is not, the
        earlier step says "Date not in the record". When a bill moved on with no committee report in the record (a
        committee can be discharged or bypassed), the committee step says so. A roll call is linked to a step only when
        exactly one passage vote in that chamber falls on that day; many bills pass by voice vote, with no roll call. The
        "Next" sentence names the chamber that would act next, and says a vote is scheduled only when the House floor
        schedule or a committee markup lists the bill. For a bill from a past Congress that did not become law, the page
        says the Congress ended without it becoming law: bills that are not enacted by the end of a Congress would have to
        be introduced again. The fold "Steps and actions" shows every recorded date with its action code, and links to the
        full list of actions at Congress.gov.
      </p>

      <h2 id="learn">Learn: the explainers and their live examples</h2>
      <p>
        The <Link to="/learn">Learn</Link> pages explain one idea each in plain language, with links to the Constitution, House
        and Senate rules and other official sources, then show it with real records from this site under "See it live."
        No one picks those records. Each is the most recent record of its kind by a fixed rule printed next to it, which looks
        only at dates, procedure and counts, never at party, sponsor or subject:
      </p>
      <ul className="plain">
        <li><strong>Most recent law:</strong> the latest date a bill became law; among laws signed the same day, the highest public law number.</li>
        <li><strong>Passed one chamber, then stopped:</strong> a bill or joint resolution that passed one chamber at least 90 days ago, hasn't passed or been rejected in the other, wasn't sent to the President, and whose latest action is within 14 days of passing (the other chamber receiving it and referring it to a committee). The most recent such passage is shown.</li>
        <li><strong>Votes:</strong> the most recent roll call of each kind, using the same labels as the vote tables: simple-majority passage of a bill, House suspension (two-thirds), Senate cloture at three-fifths, Senate confirmation and veto override.</li>
        <li><strong>Passed without a roll call:</strong> the most recent bill that passed the House with no House roll call on its passage in our records.</li>
        <li><strong>Lobbying:</strong> the bill in the current Congress that the most organizations reported lobbying on (the previous Congress in a new Congress's first weeks).</li>
        <li><strong>Committee meeting:</strong> the most recent committee meeting that has taken place. <strong>Leaders:</strong> the five core posts of each chamber held today.</li>
      </ul>
      <p>
        The examples are worked out from the database twice a day, after the bills, votes, lobbying, committee meeting and
        members updates, and published as one small file, so every visitor sees the same ones. Data pages link back to the
        matching explainer with a "How this works" line.
      </p>

      <h2 id="weekly-bill">This week's bill</h2>
      <p>
        Each week one bill is told start to finish: what it does, where it stands, the recorded vote and who reported
        lobbying on it. No one chooses it. A fixed rule picks it from the official record. The picks are worked out
        from the bill and vote records each time those records are updated (twice a day, after the bills and votes
        updates), and every visitor sees the same picks.
      </p>
      <p>
        Weeks run Saturday to Friday, using the dates Congress records (a roll call's date is its date in Washington).
        Congress rarely votes on weekends, so a week's pick is ready on Saturday morning and is at most about eight days old.
        Only a week that has ended gets a pick, so the pick doesn't change while a week is under way. Only bills and joint resolutions (H.R., S., H.J.Res., S.J.Res.) are eligible,
        because they are the measures that can become law; simple and concurrent resolutions are left out, partly because the
        House adopts its "rules" for debate by roll call nearly every week. A bill must also have at least one recorded roll
        call on its passage by the end of the week, so there is a recorded vote to show. Many bills, including many that
        become law, pass by voice vote or unanimous consent and are never picked.
      </p>
      <p>
        Eligible bills are ranked by what happened to them that week: first, one that became law or was vetoed; then one
        that passed its second chamber; then one that passed its first chamber on a roll-call vote that week; then one that
        failed a passage vote that week. Ties go to the bill with more roll-call votes on it that week (of any kind, such as
        cloture or amendments), then by type (H.R., S., H.J.Res., S.J.Res.), then to the lower number. If no bill qualifies
        in a week (a recess, for example), the page says so and shows the most recent pick. A bill that was already picked in
        an earlier week is skipped, and the next bill in the order is picked instead; if there is none, that week has no pick.
        Because of this, every week's pick is worked out in order from the first week of coverage (the week of January 3,
        2023).
      </p>
      <p>
        The vote shown is the bill's most recent passage roll call by the end of that week. You can say how you would have
        voted before seeing the result; your answer stays on the page and isn't sent or saved, and nothing is scored. The
        lobbying summary counts quarterly reports that name the bill and the clients they were filed for; it shows no dollar
        amounts, because a report's income covers every issue on it. The plain-language summary is the same AI summary shown on
        the bill page, labeled the same way. Bill dates can arrive a few days late from GovInfo, so a past week's pick can
        change once, when a late record arrives.
      </p>

      <h2 id="photos">Photos</h2>
      <p>
        Members of Congress are shown with their official portraits, from the public-domain collection kept by the
        unitedstates/images project (the official congressional photos). The mosaic of faces on the home page is built
        from that collection the same way for every serving member, in alphabetical order by last name, with no party
        colors; a member the collection has no photo for is shown as their initials, and the build records who they are. State officials are shown with the photo Open States links to only when it is on the
        legislature's or state's own website (a .gov or .us address, or the legislature's official site); photos from
        campaign, caucus, news or image-search sites are left out, so no party's photos come from its own sites. If, in a state's House or Senate, the share of Democrats with a photo
        and the share of Republicans with one differ by more than 20 points (with at least five of each), no one in that
        chamber is shown with a photo, so neither party looks more complete. This is rechecked whenever the data updates. Where a source has no photo, none is shown. County and city officials
        are shown without photos everywhere, because no source collects them for every place.
      </p>

      <h2 id="on-the-ballot">On the ballot</h2>
      <p>
        The On the ballot page lists the seats on each general-election ballot and who holds them now. It is worked out
        from term end dates, not from who is running: a seat is on a year's ballot when its holder's term ends after January 3
        of the year before and by January 3 after that year's election. That also catches a senator appointed until
        a special election. House seats for the next election appear once the members elected before it take office.
        California's cycles (statewide offices in gubernatorial years, the state Senate's odd- and even-numbered districts
        in alternate elections) follow the state constitution; Orange County's come from each official's term dates.
        After an election, once the new terms begin and appear in the official member list, each seat shows
        whether the person who held it returned and, for the Senate, who holds it now. The House shows only whether
        the member returned, because districts can be redrawn between Congresses. The site doesn't say anyone lost:
        a holder may not have run. Missing portraits show a plain grey silhouette.
        Candidates who have filed are on the 2028 candidates page.
        Who has filed: each seat's page lists everyone the FEC shows as an active candidate for that seat's next
        election. The weekly job loads the House for the next election (2028) and the Senate for the next three (2028,
        2030, 2032), so every seat is covered. For each filer it keeps the name and party as filed, the FEC's
        incumbent/challenger/open-seat status, "has raised funds" as the FEC records it, the date the FEC first received
        a filing from that candidate ("With the FEC since"), and receipts for the two years ending in the election year
        once reports exist. That date belongs to the candidate's FEC ID, so it can be earlier than the current race
        if the person filed for an earlier election. Names are shown in reading order ("Adam Schiff"); the FEC's form
        ("SCHIFF, ADAM") is in the link's title. The list is sorted the same way for every seat: incumbent first,
        then earliest first filing, then name. A candidate must register with the FEC within 15 days of raising or
        spending more than $5,000 (<a href="https://www.fec.gov/help-candidates-and-committees/filing-reports/registering-candidate/">FEC</a>).
        Registering with the FEC is not qualifying for the ballot: each state sets its own filing deadline, linked from
        each seat's page. New filers appear after the weekly update, and the page shows the date of the last one.
      </p>

      <h2 id="first-time-voter">First time voting?</h2>
      <p>
        The First time voting page gives three steps: register, know your ballot, know who represents you. It states only
        what doesn't vary from state to state: the 26th Amendment sets the voting age at 18 for U.S. citizens. Deadlines,
        ID rules and pre-registration ages differ by state and change, so the page doesn't list them; it links to vote.gov,
        the U.S. government's registration site, which leads to every state's election office. For California visitors
        (from a lookup saved on this device) it also links to the Secretary of State's online registration, registration
        status and pre-registration pages. Those links were checked to respond in November 2026. Other states' own links
        will be added only from official sources.
      </p>

      <h2 id="my-ballot">Your 2028 ballot</h2>
      <p>
        Your 2028 ballot lists every contest and statewide measure a visitor will vote on in 2028, grouped by election
        (in California, the March 7 primary and the November 7 general), in the order California ballots list them:
        President, U.S. Senate, U.S. House, state Senate, Assembly, then county and city offices, then measures. It is
        built from the district numbers of the visitor's last lookup on this device; the address is never stored or sent
        anywhere new, and nothing personal goes in the page's address. Which seats are up comes from the same rules as
        On the ballot: each official's term end date, the California Constitution's term calendar (all 80 Assembly seats;
        odd-numbered state Senate districts in presidential years), and the Orange County and city term dates on file.
        Each contest shows who holds the seat now, never a list of candidates: candidates are known only once filing
        closes and the election office certifies them. A seat whose holder for this ballot hasn't taken office yet (House
        members elected in 2026 take office on January 3, 2027; Assembly members on December 7, 2026) says when it will be
        shown. California and eight other states redraw congressional districts for the 120th Congress, so a lookup made
        on the earlier lines asks the visitor to look up again rather than guessing the new district. Deadlines and filing
        dates are shown only once the Secretary of State or the county Registrar publishes them; as of November 28, 2026
        neither had published any 2028 dates, and the page says so. The rules it lists (the 15-day registration deadline,
        same-day registration, vote by mail, pre-registration at 16) are quoted from those offices' pages and linked.
        Outside California, the page shows the federal contests in the same layout and says that state and local contests
        aren't covered yet.
      </p>

      <h2 id="ca-new-laws">New California laws</h2>
      <p>
        The list has every statute the Secretary of State chaptered in the year, in chapter order, from its Index to
        Chapters, joined to the Legislative Counsel's bulk export for each bill's subject line and lead authors.
        Nothing is picked or ranked, and there are no counts by party or author. Dates follow the rule the Secretary
        of State prints with the list (Gov. Code sec. 9600): a regular-session statute takes effect January 1 of
        the next year unless it sets a later date. Laws the list marks A (appropriation), E (election), I
        (budget-related), T (tax levy) or U (urgency) usually take effect when signed. A later operative date set in
        a law's text isn't read; the page says "unless the law sets a later date" and links the text.
      </p>

      <h2 id="ca-floor-votes">California legislators' floor votes</h2>
      <p>
        Every Assembly and Senate floor roll call of the session, with each member's position, comes from the
        Legislative Counsel's bulk export, updated daily: the tally, motion and result as recorded, and the
        member's name as printed on the roll call. A legislator's page shows a vote when the name printed for
        their chamber and district appears in their name. It gives how many roll calls they voted on, out of
        all of the chamber's this session, with the chamber median for not voting. The record doesn't say why
        a member didn't vote, and the page doesn't either. Committee votes aren't included yet.
      </p>

      <h2 id="ca-measure-votes">California: the Legislature's votes on ballot measures</h2>
      <p>
        For each measure the Legislature placed on the ballot, the measures page lists every Assembly and Senate
        floor vote on its bill, newest first, from the Legislative Counsel's bulk export (pubinfo): the tally, the
        motion and the result as recorded, each member's position, and the threshold. Bonds and legislative
        constitutional amendments need two-thirds of the membership of each house (Cal. Const. art. XVI, sec. 1;
        art. XVIII, sec. 1): 54 of 80 in the Assembly and 27 of 40 in the Senate. Party comes from the export's
        legislator table for that session. On a legislator's page, a vote is shown when the member held that
        chamber's seat for the district on the vote's date and the surname printed on the roll call is in their
        name; anything else isn't shown rather than guessed. These are the only state legislative votes on the
        site for now, and only for California.
      </p>

      <h2 id="ca-results">California election results</h2>
      <p>
        Results for California's November 3, 2026 general election come from the California Secretary of State. While
        counties count ballots, they are the semi-official results the Secretary of State publishes on
        electionresults.sos.ca.gov, read twice a day from the same public data feed that site uses. Those numbers
        change as counting continues, so each result shows when the Secretary of State last updated it. Counties finish
        their official canvass by December 3, and the Secretary of State certifies the results on December 11, 2026 in
        the Statement of Vote. Once the Statement of Vote's spreadsheets are posted and cover every race, the site adds
        up their county totals, shows those in place of the semi-official numbers, and marks the results certified.
      </p>
      <p>
        Covered: the eight statewide offices, the four Board of Equalization districts, the statewide ballot measures,
        the 20 State Senate districts on the ballot (the even-numbered ones; the California Constitution staggers Senate
        terms), all 80 Assembly districts and all 52 U.S. House districts (no U.S. Senate seat from California was on the 2026 ballot). Candidate names, party
        and measure titles are shown as the Secretary of State prints them. Civic Atlas doesn't call races or mark
        anyone as the winner; it shows each candidate's votes and percent. California used new congressional maps in
        2026, so a member's page shows a 2026 race only when the name printed on the ballot matches the member's name
        (ignoring capital letters and punctuation), never by district number alone. A state legislator's page, and the
        lookup while a new term's member list is being updated, show the race for the seat itself, by district: the
        race belongs to the seat, and the page doesn't say who won it.
      </p>

      <h2 id="election-results">Election results</h2>
      <p>
        Member pages list each general election in which the member was a candidate, and the On the ballot page shows a
        seat holder's share of the vote, from official certified results. The main source is the FEC's Federal Elections
        publication, which compiles each state's certified results for the Senate and House, including special elections,
        runoffs and ranked-choice rounds. The FEC publishes it long after the election (Federal Elections 2022 appeared in
        2025). For a year the FEC hasn't published yet, results come from the House Clerk's Statistics of the Presidential
        and Congressional Election, published a few months after the election; 2024 currently comes from the Clerk. A
        monthly job checks for new publications and switches a year to the FEC's file once it appears.
      </p>
      <p>
        Names and parties are shown exactly as printed: the FEC prints "Last, First" and party codes (D, R, LIB, W for
        write-in), the Clerk prints full names and party names. In New York, Connecticut and other states where a candidate
        can run on more than one party line, each line is listed and the total is the candidate's combined vote. In the
        FEC's file, percent is as printed: the share of all votes cast in the race. The Clerk prints votes only, so for
        those years the percent is calculated here, as the candidate's votes over all votes printed for the race, leaving
        out blank, void, over- and under-votes. Some states don't print unopposed candidates on the ballot, so there is no
        vote count for them. The site doesn't mark winners or margins: the On the ballot page says who held each seat
        afterward from the official member list.
      </p>
      <p>
        Members are matched to candidates by FEC candidate ID, the same IDs the member data carries. The FEC's file
        prints an ID for each candidate. For Clerk years, IDs come from the FEC's list of congressional candidates on
        general-election ballots, matched within the same race by last name (and first name, or a one- or two-letter
        spelling difference). When a source prints one ID for two candidates in the same race, the ID stays only with the
        candidate who is the member of Congress holding it, and otherwise is dropped, so that race may not appear on
        that member's page.
      </p>

      <h2 id="leadership">Leadership and Speaker elections</h2>
      <p>
        Leadership posts (Speaker, floor leaders, whips, President pro tempore, and party conference and caucus
        officers) come from the public-domain congress-legislators dataset, with titles shown as published there and
        the date each post began. A post counts as current from its start date until its end date; when the dataset
        lists no end date yet, it stays current until the dataset is updated. Member pages and lookup cards show
        current posts only, in the same words for everyone. Each week the leaders shown are checked against house.gov
        and senate.gov. When the dataset is behind, we correct the post from the official page, mark it "updated from
        the official leadership page" with a link, ask the dataset's volunteers to fix it, and drop our correction once
        they have.
      </p>
      <p>
        Speaker elections are House roll calls the Clerk records as "Election of the Speaker", from 2023 on. Members
        answer with a name, so each position is a name as the Clerk recorded it, or "Present" or "Not Voting". We count
        the positions on each ballot and show the Clerk's recorded result unchanged; on these ballots the Clerk's
        result is the name with the most votes, whether or not it is a majority. A Speaker is elected by a majority of
        the votes cast for a person by name, so we also show that number, worked out from the counts. Ballots are
        numbered within each election, which ends with the ballot on which a candidate received a majority. Committee
        chairs and ranking members are the full committees' rosters for the latest Congress on record.
      </p>

      <h2 id="polls">Approval polls</h2>
      <p>
        Approval polls measure opinion at the time of a survey, not an official's record, and they are labeled that
        way wherever they appear. Results differ by pollster and by method (who was asked, how they were reached, how
        the question was worded), so each result is shown on its own, side by side, with its pollster, fieldwork dates,
        sample size and population, margin of error (or "not stated"), the question as published and a link to the pollster's own
        release. We never average, combine or adjust results, and lists of officials are never ordered by approval
        unless a reader sorts them that way; they start in alphabetical order.
      </p>
      <p>
        Polls of individual members are gathered the same way for every state (since Dec 18, 2026): for each of the 50
        states, we look for job-approval questions about its senators from every qualifying pollster that polls there,
        read the numbers from the pollster's own release, and record which pollsters were checked even when nothing
        was found. Favorability questions don't count. Most such polls come from in-state universities, which poll some
        states often and others rarely, so coverage differs by state; the approval page says how many members have a
        qualifying poll.
      </p>
      <p>
        <strong>Which pollsters qualify.</strong> A pollster qualifies if it is a member of the American Association
        for Public Opinion Research's <a href="https://aapor.org/standards-and-ethics/transparency-initiative/">Transparency
        Initiative</a>, checked against AAPOR's current member list, or is Gallup or Pew Research Center, two
        long-running pollsters that publish their methods. The member list was copied from aapor.org on December 4,
        2026, and is kept with its date in the polls data file; it is rechecked periodically, and a weekly check
        warns when the last check is about six months old. A pollster is added only when it is on that list. The rule is the same for every official and every party;
        no pollster is added or left out for its results.
      </p>
      <p>
        <strong>Which results are shown.</strong> Only results published with their fieldwork dates and approve and disapprove figures. Sample size and margin of error are shown exactly as the pollster printed them, with the pollster's own term (for example, a credibility interval), and read "not stated" when the release has none; the same goes for the question wording ("Question wording not published"). For each official, we show
        the latest result from each qualifying pollster whose fieldwork ended within the last 12 months; a result
        drops off the page automatically once it is older than that, and a weekly check flags it so the list is
        refreshed. When a release reports results for more than one group (all adults, registered voters, likely voters), every group with printed approve and disapprove figures is shown, each with its own sample size and margin of error and in the same fixed order for every poll. Approve and disapprove are shown as the pollster published them, with no recalculation. Every
        number is checked against the pollster's own release page or PDF, not news coverage, and that release is
        linked. Where no qualifying poll exists, the page says so in the same words for every official.
      </p>
      <p>
        Congress as a whole also has Gallup's trend since 1974, from Gallup's published trend table, drawn as a chart
        with every reading in a table beside it. Polls are never placed next to a specific vote.
        All results are on the <Link to="/approval">approval polls page</Link>.
      </p>

      <h2 id="hearings">Committee hearings and meetings</h2>
      <p>
        Hearings, markups and business meetings in both chambers come from Congress.gov's committee meeting records,
        from 2023 on, updated daily: date, committee, location, video, documents, and the bills and nominations on the
        agenda. Witness lists and written testimony appear for House hearings only. House committees file them in the
        central record; Senate committees post them on their own websites, so Senate hearing pages link there instead.
        A meeting's bills are the ones the record lists, which may not include every bill discussed.
      </p>
      <p>
        Each meeting has its own page showing the title, date, committee, witnesses with the position and organization
        as published, written statements, documents and video. When the Government Publishing Office has printed the
        hearing's transcript, the page links it on GovInfo (the link is built from the jacket number in the Congress.gov
        record), and also from Congress.gov. The <Link to="/hearings">hearings list</Link> can be filtered by committee,
        chamber, Congress, type and date, and searched by the organization or title a witness gave, for example a company's
        name, so every hearing where someone from it testified can be found. The search reads the witness lists, so it covers
        House hearings only; a Senate hearing won't appear even if someone from the organization testified. Names of individual
        witnesses are not searched.
      </p>
      <p>
        <strong>Committee members at the time</strong> is the committee's roster for that Congress, from
        unitedstates/congress-legislators, with the majority and the minority each listed in alphabetical order by last name,
        the same for both. A roster is not attendance:
        committees don't publish an official attendance list. Who asked questions is in the printed transcript, which the
        Government Publishing Office usually posts months later. A member's page links to the meetings of the committees
        and subcommittees they sit on, in the same way for every member; that list shows their committees' meetings, not who
        attended or took part.
      </p>

      <h2 id="map">The map</h2>
      <p>
        District lines come from the Census Bureau: its cartographic boundary file for the current Congress, and its
        2026 TIGER/Line files for the next one, trimmed to the coastline. Lines are simplified so the map loads quickly,
        so near a boundary the map can be off by a block or so; the address lookup uses exact lines. Districts are all
        drawn in one color unless you choose a shading (below); otherwise party appears only beside names. The street map is from OpenFreeMap, built on
        OpenStreetMap data; it needs no account, and we don't send it anything about you, though like any website it
        sees requests for the map tiles your browser shows.
      </p>
      <p>
        District figures (population, median age, household income, home value, education and poverty) are the Census
        Bureau's American Community Survey 5-year estimates for each district. They are survey estimates, so each has a
        margin of error, and they describe the years surveyed rather than today. Counties show how many district
        residents live in each. Cities and towns are listed when their center point falls inside the district; a
        district that lies inside one big city (most of Manhattan, for example) instead shows the city that covers most
        of its land, marked as part. The Census Bureau hasn't published figures for the new lines in states that
        redrew, so those districts show none yet.
      </p>
      <p>
        <strong>Two views.</strong> The geographic map shows land area, so a district covering thousands of square
        miles looks far bigger than a city district with about as many people. The equal-population view draws every
        House district as the same size hexagon, because each has roughly the same number of people: after the 2020
        Census, each member represents{" "}
        <a href="https://www.census.gov/newsroom/press-releases/2021/2020-census-apportionment-results.html">761,169 people on average</a>{" "}
        (states' districts differ somewhat because seats are whole numbers; within a state, districts are drawn to
        nearly equal population). Tiles are grouped by state and placed roughly where the states are. The layout is our
        own, made by a program (scripts/maps/tiles.mjs) from the Census boundary files: each state starts from a point in a fixed
        grid of rough relative positions (Washington top left, Maine top right, Florida bottom right); the country is
        drawn as one gap-free block of 432 tiles around those points; the tiles are then divided so each state gets
        exactly as many as its seats, as close to its point as possible, in one connected piece, with Alaska and
        Hawaii as separate blocks at the lower left. Within a state the districts are matched to tiles so that their order north to south and east to west follows the map. It is
        approximate; neighbors on the tiles are not always neighbors on the ground. Non-voting delegates (the
        District of Columbia and the territories) are shown in a separate row, since their seats are not apportioned
        by population. Senate seats are per state (two each), not per person, so neither view applies to the Senate.
      </p>
      <p>
        <strong>Shading.</strong> Off by default. "Party of current representative" colors each district by the party
        of the member serving today (D blue, R red, independents and others grey, with the letter on each tile and in
        the legend); it shows who holds each seat, not how close the vote was, and a seat whose new term has begun
        before the member list updates is shown in light grey as updating. "People per square mile" divides each
        district's population (the American Community Survey 5-year estimate above) by its land area (the ALAND field
        of the Census boundary file the map is drawn from; water is not counted). It uses one green scale in six steps,
        each about five times the one before, because district densities range from about one person per square mile
        to tens of thousands. For the 120th Congress's new lines, where the Census Bureau hasn't published district
        figures, each new district shows its state's population divided by its number of districts.
      </p>

      <h2 id="electoral">The Electoral College page</h2>
      <p>
        Electoral votes per state and the District of Columbia are the{" "}
        <a href="https://www.archives.gov/electoral-college/allocation">National Archives' allocation</a>, based on the 2020
        Census and in effect for the 2024 and 2028 elections (538 in all; 270 is a majority). Each state's count is checked
        against its House seats in the Census Bureau's apportionment table plus two. The numbers change after the 2030
        Census, starting with the 2032 election, and the page will be updated then.
      </p>
      <p>
        <strong>People per electoral vote.</strong> A state's population divided by its electoral votes. For the 50 states
        the population is the Census Bureau's{" "}
        <a href="https://www.census.gov/data/tables/2020/dec/2020-apportionment-data.html">2020 apportionment population</a>{" "}
        (residents plus federal employees and military, and their families, living overseas, counted in their home
        state), the same figure used to divide House seats. The District of Columbia has no apportionment figure, because it
        has no House seats to apportion, so its row uses its 2020 Census resident population (689,545). The national average
        is everyone in those figures (331,797,979) divided by 538. "Compared with the national average" is the state's
        figure divided by that average, to two decimals; rank 1 is the state with the fewest people per electoral vote.
        The table starts in alphabetical order. These are counts from April 1, 2020, not current estimates, and the page
        describes the arithmetic only: it doesn't rate the system or any state.
      </p>
      <p>
        <strong>Two maps.</strong> The geographic map draws the Census Bureau's state boundary files (the same ones as the
        district map), projected so Alaska and Hawaii sit below the Southwest; states too small for a label inside are
        labeled in a column to the east, joined by a line. The map sized by electoral votes draws each of the 538 votes as
        a same-size hexagon, grouped into one connected block per state, with the country as one block with no gaps and
        Alaska and Hawaii apart at the lower left. It is made by the same program as the equal-population House map
        (scripts/maps/electoral.mjs, using scripts/maps/tiles.mjs), with the District of Columbia placed between Maryland
        and Virginia; it is approximate, and neighbors on the tiles are not always neighbors on the ground. Neither map
        uses party colors unless you choose presidential results (below). "People per electoral vote" shading uses one
        green scale in six steps of 100,000 people per electoral vote.
      </p>
      <p>
        <strong>Presidential results.</strong> Off by default. When chosen, each state is shaded by the candidate who won
        its popular vote, with the party letter and the margin between the two leading candidates printed on it
        ("R+14": the leader's share minus the runner-up's share of all votes cast for President in the state, in
        percentage points). Color steps are under 5, 5 to 10, 10 to 20, and 20 or more points, lighter for closer results,
        in the same blue and red as the party badges. Results come from the official compilations of certified results:
        the FEC's <a href="https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/">Federal Elections</a>{" "}
        publications (2016, 2020) and, until the FEC posts 2024, the House Clerk's{" "}
        <a href="https://clerk.house.gov/member_info/electionInfo/2024/statistics2024.pdf">Statistics of the Presidential and Congressional Election of 2024</a>.
        Maine and Nebraska give one elector to the winner of each congressional district; on the map sized by electoral
        votes those tiles show the district's own winner and margin from the state's certified results where we have them
        (a state whose district results we haven't loaded shows its statewide result, with the split in electoral votes
        on its label). The 2016 and 2020 elections used the 2010 Census allocation, so the sized map, whose tiles follow
        today's allocation, offers only 2024; earlier years are on the geographic map.
      </p>
      <p>
        <strong>County map (coming).</strong> A map with one circle per county, its area in proportion to the ballots cast
        there, will use the MIT Election Data and Science Lab's County Presidential Election Returns 2000-2024 (Harvard
        Dataverse, doi:10.7910/DVN/VOQCHQ, CC0), cited by version, with links to each state's certified results, because no
        government source compiles county results nationwide.
      </p>
      <p>
        <strong>How it works.</strong> The short explanation links each point to the Constitution (Article II, Section 1;
        the 12th, 20th and 23rd Amendments), the National Archives, Maine's and Nebraska's statutes for their
        district-by-district electors, and the Electoral Count Reform Act of 2022 (Public Law 117-328, Division P, Title I)
        as codified in title 3 of the U.S. Code. Key dates come from the Archives' official calendar once it is published
        for the next election; until then the page gives the rules in law instead of dates.
      </p>

      <h2 id="new-lines">Your district from Jan 3, 2027</h2>
      <p>
        In states whose House lines change with the 120th Congress (listed in the map files), the address lookup also
        shows which district the address will be in from January 3, 2027. The current district comes from the address
        lookup service, as always. The new one also comes from that service, which places the address on the 120th
        Congress's lines; it is asked only in those states and only for a full street address. If it doesn't answer, the
        page falls back to the Census Bureau's 2026 TIGER/Line lines for the 120th Congress, simplified as the map draws
        them: the lookup returns the address's location, rounded to about 10 meters, and when that location is within
        150 meters of another new district, the page names both and points to the county elections office rather than
        picking one. The location is not stored, logged, put in saved or shared links, or sent to the street map. The map
        under "See the old and new lines" draws those simplified lines. No one is named as the new district's representative until the official
        member list adds the new terms after January 3.
      </p>

      <h2 id="accuracy">Checking our accuracy</h2>
      <p>
        Every week, a program picks random facts from this site (how members voted, who sponsored and cosponsored
        bills, law numbers, campaign receipts) and compares each with the original record at the House Clerk,
        the Senate, GovInfo and the FEC. Any difference is investigated, and errors we find are listed on the
        {" "}<Link to="/corrections">corrections page</Link>.
      </p>
      <AccuracyStatus />

      <h2 id="compare">Comparing two members</h2>
      <p>
        The comparison counts roll calls where both members voted Yea or Nay (Guilty or Not Guilty in impeachment
        trials) and reports how often their votes matched. Every kind of roll call counts, including procedural
        votes and amendments, so the figure describes all recorded votes rather than final passage alone. Roll calls
        where either member was absent or voted Present are left out. Only members of the same chamber can be
        compared, since each chamber votes separately.
      </p>

      <h2 id="money">Campaign finance</h2>
      <p>
        Totals come from each campaign's reports to the Federal Election Commission, by two-year cycle.
        For the most recent cycle, a member page also shows:
      </p>
      <ul className="plain">
        <li><strong>Contributions by size:</strong> money from individuals, grouped by the size of each gift. Gifts under $200 don't have to be itemized, so they're shown as one total.</li>
        <li><strong>Where itemized donors live:</strong> itemized contributions from individuals, split by the state in the donor's address (FEC's by-state totals). Only donors giving more than $200 in the cycle are itemized, so small-dollar money isn't included, and an address is where the donor lives, not where they work. Military and overseas addresses count as outside the member's state.</li>
        <li><strong>Donors' employers:</strong> the employers individual donors wrote on their forms, ranked by total. Companies can't contribute directly to federal campaigns; these are gifts from people. Entries that don't name an employer (Retired, Self-employed, Not employed, Homemaker, Student, Information requested, N/A and blanks) are left out of the ranking.</li>
        <li><strong>PACs and other committees:</strong> the committees (PACs, party committees and other candidates' committees) that gave the most to the campaign in the cycle, with each one's total. Totals come from the FEC's bulk file of contributions from committees to candidates, as reported by the giving committee, and are refreshed weekly; the page gives the date the FEC last updated the file. Counted: direct contributions and in-kind contributions (FEC transaction types 24K and 24Z) to the candidate's principal or authorized committees, including memo entries the giving committee lists for the campaign, as the FEC advises for its bulk data. Refunds and voided contributions that the giving committee reports as negative entries are subtracted; a refund the campaign made that the giver hasn't reported yet is not. Not counted: independent expenditures (listed under outside spending), party coordinated expenditures, gifts to a joint fundraising committee or leadership PAC, entries described as earmarks (individuals' contributions passed through the committee, not its own), and transfers between a candidate's own committees. Because the figures are the giving committees' reports, they can differ from the campaign's own receipts by timing. Federal limits keep each committee's giving to a few thousand dollars per election, so many committees tie; ties are listed alphabetically.</li>
        <li><strong>Outside spending:</strong> money spent by groups such as super PACs to support or oppose the candidate without coordinating with the campaign, as reported to the FEC.</li>
      </ul>
      <p>No individual donor is named here, and FEC rules bar using donor names for soliciting contributions or commercial purposes.</p>

      <h3 id="money-rules">Rules for money figures</h3>
      <ul className="plain">
        <li><strong>Money is never placed next to a vote.</strong> Campaign money and votes are shown in separate sections, and no page or sentence links a contribution to a vote, a bill or a position ("received X before voting on Y"). The records show when money was given and how a member voted; they don't show why, and the site doesn't suggest a reason.</li>
        <li><strong>Shares and medians, not just totals.</strong> A total alone is hard to read: Senate races cost more than House races, and some seats are contested more than others. So the figures are also given as a share of all money the campaign raised, beside the median for the member's chamber. The median is the middle value among voting members with totals on file; delegates and the resident commissioner are listed but not counted, and a member without data in a column is left out of that column's median.</li>
        <li><strong>One cycle, one campaign, the same way for everyone.</strong> The member comparison on the <Link to="/money">campaign money page</Link> and the "Where the money came from" table on member pages use the latest two-year cycle whose general election has passed. Each member is shown with their campaign for the chamber they serve in. A campaign for another office in the same cycle (for example, a House member running for Senate) is noted, not added in, because money can move between a candidate's committees and would be counted twice. When the FEC lists one committee under two candidate IDs with identical totals, it is counted once.</li>
        <li><strong>Categories are the FEC's.</strong> Donors' employers are shown as written on the forms, and committees by the names and categories the FEC records. The site doesn't sort donors into industries of its own or from other organizations.</li>
        <li><strong>Sorting is offered, not chosen for you.</strong> The comparison table opens in alphabetical order; any column can be sorted, and filters for chamber, state and party apply the same way to everyone.</li>
        <li><strong>Empty is labeled.</strong> "None reported" means the reports show nothing on that line. "Not collected" means the site doesn't have that detail for the campaign yet.</li>
      </ul>
      <p><strong>Figures on member pages and the comparison table:</strong></p>
      <ul className="plain">
        <li><strong>Raised</strong> is the campaign committee's total receipts, including transfers from its joint fundraising committees and any loans. <strong>From PACs</strong> is contributions from political action committees and other non-party committees; <strong>from party committees</strong> is contributions from party committees (coordinated party spending is not a contribution and isn't included). <strong>Candidate's own contributions</strong> are gifts from the candidate's personal funds; <strong>loans from the candidate</strong> and <strong>other loans</strong> are listed separately once collected. <strong>Debts owed</strong> is what the campaign reported owing at the end of its latest report. All come from the FEC's candidate totals.</li>
        <li><strong>Gifts of $200 or less</strong> are unitemized contributions from individuals, from the FEC's receipts by size. <strong>Itemized gifts from home state</strong> is the share of itemized individual money (donors giving over $200 in the cycle) with an address in the member's state.</li>
        <li><strong>Outside spending</strong> totals independent expenditures for and against the candidate from the FEC's processed Schedule E data, which can trail the 24- and 48-hour reports filed in the weeks before an election.</li>
      </ul>
      <p><strong>What these figures can't show:</strong> who gave $200 or less; who funds groups that don't disclose their donors, such as 501(c)(4) and 501(c)(6) organizations; who funds an LLC or nonprofit that gives to a super PAC; a member's leadership PAC (a separate committee, not yet on this site); party coordinated spending; and anything filed after each row's "through" date. The comparison is rebuilt weekly after the FEC jobs run. <Link to="/money#not-disclosed">More on what isn't disclosed</Link>.</p>

      <h3 id="employer-lookup">Looking up an employer or a company PAC</h3>
      <ul className="plain">
        <li><strong>What the employer lookup adds up.</strong> For each serving member's principal campaign committee (for the chamber they serve in), in the latest cycle with money and the one before, every employer total from the FEC's itemized individual contributions (OpenFEC schedule A by employer), as the donor wrote it. The lists are read from the FEC over several days when a cycle starts and re-read weekly for the latest cycle; the page says how many committee-cycles have been read. Each committee's total itemized gifts from individuals (FEC committee totals) is shown beside the employer's total so the size of one can be read against the other.</li>
        <li><strong>The FEC's limits.</strong> The by-employer totals cover itemized contributions only: those from donors who gave more than $200 to the committee in the cycle. Smaller gifts have no employer on file. The employer is self-reported text, so one company appears under many spellings ("NVIDIA", "Nvidia Corp.", "NVIDIA CORPORATION"), misspellings and subsidiaries' names, and some donors leave it blank or write something else.</li>
        <li><strong>Spellings are never combined silently.</strong> The lookup lists every spelling that contains the text typed. Those where the typed words appear as whole, consecutive words (ignoring capitals and punctuation) start checked; the rest are listed unchecked. The table adds up exactly the checked spellings, and each spelling has its own checkbox. Entries that don't name an employer (Retired, Self-employed, Not employed, Homemaker, Student, Information requested, N/A and blanks) are not stored.</li>
        <li><strong>Individuals, not companies.</strong> Companies can't give to federal campaigns. The figures are gifts from individual people, who give their own money; the FEC doesn't check the employer they list, and a person who lists an employer isn't acting for it. No individual donor is named on this site; each row links to the FEC's own itemized records for that committee and spelling. FEC rules bar using donor names for soliciting contributions or commercial purposes.</li>
        <li><strong>PACs.</strong> A PAC search finds committees whose name or connected organization (as the FEC records it) contains the text typed, using the FEC's committee master file; the committee and organization categories shown are the FEC's own codes. Gifts come from the FEC's bulk file of committees' contributions to candidates, with the same rules as the member page's PAC list (direct and in-kind contributions to the candidate's principal or authorized committees, refunds netted, earmark entries left out). Only committees whose FEC record names a connected organization are searchable, which leaves out most super PACs and leadership PACs. A company's PAC is a separate committee funded by individuals, not the company itself.</li>
        <li><strong>Money only, the same for every member.</strong> The tables are sortable and open in alphabetical order, with the same columns and wording for every member. Neither lookup shows votes or hearings, and no hearing or vote page shows money; nothing on the site links a contribution to a vote, a bill or a hearing.</li>
      </ul>

      <h3 id="money-compare">Comparing a group of members with an employer or PAC</h3>
      <ul className="plain">
        <li><strong>What the tool is.</strong> <Link to="/money/compare">The comparison page</Link> lets a reader choose a group of members and one employer or one company PAC, and shows the same money figures as the lookups above for exactly those members. The site never puts money next to a hearing or a vote on its own; this page does it only because the reader built the comparison, and the link in the address bar reproduces the view. The hearing page and the employer lookup still show nothing of the other.</li>
        <li><strong>The group.</strong> Either a hearing's committee at the time, listed exactly as the hearing page lists it (the subcommittee's roster for a subcommittee meeting, otherwise the full committee's, for the meeting's Congress when it is on file), or a committee or subcommittee for a Congress. Every member of the roster is a row, including members who received nothing, in alphabetical order by last name unless the reader sorts by a column. Committee membership is not attendance; the meeting record doesn't say who attended.</li>
        <li><strong>The money.</strong> The same scope as the lookups: each member's principal campaign committee for the chamber they serve in, in the latest cycle with money and the one before. For an employer, the reader checks spellings exactly as in the lookup (nothing is combined for them), and the amount is the itemized contributions from people who listed those spellings, with the number of gifts and the committee's total itemized contributions from individuals for context. For a PAC, the amount is what the checked committees reported giving the member's committee, net of refunds, with the FEC's total from PACs and other non-party committees for context. The share is the amount divided by that context total. Each amount links to the FEC's own itemized search, as in the lookups. A member whose committee has not been read yet for a cycle shows "Not collected", not zero; this matters while the employer lists are still being loaded.</li>
        <li><strong>Figures for context.</strong> Above the table, one row gives the group's figures (members counted, how many received anything, the median per member, and the total) and one row gives the same figures for every serving voting member of the chamber whose committee has been read, so a reader can see whether the group looks different from the chamber. Medians include members who received nothing. Delegates and the resident commissioner are shown when they are in the group but are not counted in the chamber figures, as in the campaign money table's medians. A group with members of both chambers (a joint committee) gets a row for each.</li>
        <li><strong>What the table doesn't say.</strong> The note under it is fixed: individuals give their own money and wrote the employer themselves; only itemized contributions (over $200 per cycle) are included; contributions can come before or after a hearing and the table doesn't show timing; committee membership is not attendance. The page has no headline and no sentence relating the money to a hearing, to anyone's questions or to any vote, and no member is highlighted. A difference between the group and the chamber is not evidence that one caused the other.</li>
      </ul>

      <h2 id="white-house-notices">White House notices of signed and vetoed bills</h2>
      <p>
        Congress.gov can take several days to post that the President signed a bill. The White House posts a notice
        ("Congressional Bill … Signed into Law" or "… Vetoed") the same day. Every hour we read those notices from the
        White House's site map and keep only the bill numbers, the action and the date printed in the notice, for bills
        already in our record. A notice is shown only while Congress.gov hasn't posted the same action, and it is always
        labeled "according to the White House" with a link. The notices' own descriptions of each bill are not used.
        Once Congress.gov posts the action, the record shows that instead.
      </p>

      <h2 id="appropriations">Which spending laws are in force</h2>
      <p>
        The budget page lists the 12 regular appropriations areas in the order the year's continuing resolution
        lists them. Each row says whether the area is funded for the full year by a law, funded by a continuing
        resolution, or not yet funded. The rows are kept by hand in one file, updated once for each funding law
        the day it is enacted: the law's number, the division that funds each area, and the continuing
        resolution's end date as the law states it, and its condition in plain words, with the section cited. Code
        doesn't work out the date, because later laws change it by amending the earlier one. CRS's
        Appropriations Status Table on Congress.gov is linked as a cross-check. The page shows the date, never a
        countdown.
      </p>

      <h2 id="budget">Federal budget</h2>
      <p>
        The budget page uses the Treasury's Monthly Treasury Statement, Table 9 ("Summary of Receipts by
        Source, and Outlays by Function"). Each fiscal year's figures are the September statement's
        year-to-date totals; the current year shows the latest month. Outlays are money actually paid
        out, which differs from what Congress appropriates in a given year. Categories and their names
        are Treasury's; some, such as undistributed offsetting receipts, are recorded as negative amounts
        and reduce the total. "Of every $100" divides each category by total outlays (or receipts).
        The year-by-year chart groups spending into the six functions that were largest in most years
        since 2015 (Social Security, Medicare, Health, Net Interest, Income Security, National Defense)
        and everything else, which is total outlays minus those six. Its line marks total receipts.
      </p>
      <p>
        Debt figures come from Debt to the Penny: total public debt outstanding, split into debt held by
        the public and intragovernmental holdings, on the last business day of each fiscal year and the
        latest day published. Both datasets come from the Bureau of the Fiscal Service's Fiscal Data API
        and are rebuilt monthly, after the statement is released.
      </p>
      <p>
        The surplus or deficit since 1940 comes from the Office of Management and Budget's Historical
        Tables, Table 1.3: receipts, outlays and the surplus or deficit in dollars of each year, in
        inflation-adjusted dollars, and as a share of gross domestic product, all as OMB publishes them.
        Only actual years are used; the table's estimates for later years are left out. OMB updates the
        tables with each President's Budget, so its latest actual year can trail the Treasury figures above.
      </p>
      <p>
        Under that chart, three rows show who was president and which party held the majority in the
        Senate and the House, on the same fiscal-year scale. Presidents' dates come from the White House;
        majorities from the Senate's and the House Historian's party division tables, as each chamber
        organized, with independents counted with the party they caucused with. Every party is drawn the
        same way. The rows are context for the dates, not a finding about who caused a deficit.
      </p>
      <h2 id="lobbying">Lobbying on bills</h2>
      <p>
        Under the Lobbying Disclosure Act, lobbying firms and organizations that lobby for themselves file a
        report each quarter for each client. The report lists the issues they lobbied on, often naming bills
        by number. Bill pages list the clients whose reports name that bill, the firms that did the lobbying,
        and the quarters it was reported.
      </p>
      <p>
        Bill numbers are read from the report's text (for example "H.R. 4791" or "S.1462"). A number is matched
        to the Congress in session in the report's year, and only bills this site tracks are kept. A report
        that names a bill by title alone, without its number, isn't counted. When a report is amended, only the
        latest version is used.
        A report sometimes cites a bill by its number from an earlier Congress (for example, "Equality Act
        (H.R. 5 / S. 393)" in a 2023 report, numbers the Equality Act had in 2021–2022). When the report writes
        a bill's name right next to its number, that name is compared with the short and official titles of
        the bill that has the number in the report's Congress; if they plainly differ, the number isn't
        linked to that bill. The comparison ignores capitalization, punctuation, "the" and a trailing year,
        and accepts a name that is contained in a title or shares most of its words. When no name is written
        next to the number, the number alone decides, so a report that cites an earlier Congress's number
        without a name can still be matched to whatever bill has that number now. Each listing links to the
        report, so the wording can be checked.
      </p>
      <p>
        A report lists the bill; it doesn't say whether the client supported or opposed it, or what was
        asked for. Reports state income or expenses for the whole report, covering every issue on it, so this
        site doesn't attribute dollar amounts to individual bills. Each listing links to the report itself.
      </p>
      <p>
        Each report also lists the lobbyists who worked on each issue and any "covered" executive or
        legislative branch position each one held in the past 20 years. Bill pages list those lobbyists and
        their positions exactly as filed, for the issues that name the bill. Wording varies from filer to
        filer, and some entries don't describe a government job; we don't edit them or match names to
        members of Congress.
      </p>
      <p>
        Source: LDA.gov, run by the Secretary of the Senate and the Clerk of the House. The Senate Office of
        Public Records can't vouch for data or analyses derived from these reports after they're retrieved.
      </p>

      <h2 id="trades">Stock trades</h2>
      <p>
        Under the STOCK Act, members of Congress must report each purchase, sale or exchange of stocks,
        bonds and similar assets over $1,000 by themselves, their spouse or dependent children, within
        30 days of learning of it and no later than 45 days after the transaction. These reports are
        called Periodic Transaction Reports.
      </p>
      <p>
        Trades are shown as filed: the asset's name, the amount as the range the law requires (exact
        figures are not disclosed), and who owned it. "Days to report" counts from the transaction date to
        the date the report was filed; more than 45 is noted, since that is the law's outer limit. The
        records don't show whether a late fee was paid or waived. When a report lists a trade date after
        its own filing date, the dates are shown as filed and not counted either way.
      </p>
      <p>
        The <Link to="/trades">stock trades page</Link> adds up the same filings for every member over a period
        you choose, by member and by security. Because each trade is disclosed only as a range (for example
        $1,001 to $15,000), every total is a range too: the sum of the lower bounds to the sum of the upper
        bounds. A filed range with no upper limit ("Over $1,000,000") leaves the upper total unstated, and the
        page says so. Purchases are "purchase"; sales are "sale" and "sale (partial)"; exchanges are counted
        in transactions only. Periods use the transaction date as filed, and the ones that end at today leave
        out dates after today, which are filing errors. A security is its ticker as filed or, when none was
        filed, its asset name with spacing normalized; the same company filed under different names with no
        ticker is therefore not combined. Members are listed A to Z by default and securities by number of
        transactions, which ranks securities, not people. Nothing there prices a trade, measures a return, or
        relates a trade to a vote, hearing or news item. The 45-day deadline is in the STOCK Act, 5 U.S.C. § 13105(l).
      </p>
      <p>
        Amended reports often repeat trades from an earlier report. Each trade is shown once, from the
        first report that listed it. Trades that first appear in an amended report are never counted
        as reported after 45 days, since an amendment's date can reflect a correction rather than when
        the trade was first disclosed. Reports filed on paper are linked but not
        itemized. Coverage starts January 2023 (the 118th Congress), like the votes and bills. Reports whose filer can't be matched to a member who served at the time or within a year before the report (candidates, for example) are not shown on member pages; they are recorded and counted in the update log.
      </p>
      <p>
        By law (5 U.S.C. § 13107), these reports may not be used for any commercial purpose other than by
        news media for dissemination to the public, for determining anyone's credit rating, or for
        soliciting money.
      </p>

      <h2 id="disclosures">Annual financial disclosures</h2>
      <p>
        Members of Congress file an annual financial disclosure report each year for the previous calendar year,
        due May 15; extensions of up to 90 days can be granted, and a member who leaves office files a termination
        report. Each member page shows which reports are on file, the calendar year each covers, the date it was
        filed and a link to the official filing, for every member of both chambers. It does not show or total
        any asset, income, debt or net worth, and it does not itemize anything in the reports. Amendments are
        listed as their own entries with their own dates. Filing types are shown as the official sources name
        them: annual, amendment, new filer and termination.
      </p>
      <p>
        <strong>Sources.</strong> House: the Clerk's yearly financial disclosure index
        (<code>{"{year}FD.xml"}</code>, read from <code>{"{year}FD.zip"}</code>), which codes each filing; the codes used are
        O (annual report), A (amendment), H (new filer) and T (termination), each checked against a filing of that
        type on the Clerk's site. The link goes to the filing's PDF in the Clerk's public disclosure folder.
        Senate: the Electronic Financial Disclosure search, report type "annual", which also lists amendments and
        terminations; each report's own page is linked, and a paper filing links to its scanned copy. Other House
        index entries (candidate reports, periodic transaction reports, extension requests, withdrawals,
        duplicates) are not annual reports and are not shown here; the trades job reads the periodic reports.
        Coverage starts with filings made in 2023, like the rest of the site, and the job runs weekly.
      </p>
      <p>
        <strong>Matching to members.</strong> A filing is matched to a member by the filer's name (and, in the House,
        state and district) using the same rule and the same window as stock trade reports: the member held a seat on the
        filing date or left within the year before. For House filings the match also needs the Clerk's "Hon." prefix
        or a first name that starts like one of the member's names, because the index also lists staff. Filings that
        match nobody are recorded and counted in the update log, not shown on member pages.
      </p>
      <p>
        <strong>What "none on file" means.</strong> For a member who held a seat at any time in the latest calendar year whose
        report has come due, the page says "No annual report on file for that year as of" the date the job last ran
        successfully. That is a statement about this site's copy of the official indexes: the report may not be filed, an
        extension may be in effect, or the name may not have matched, so the page links to the official search. The rule
        is the same for every member. Until the job's first run the page says the reports aren't loaded yet.
      </p>
      <p>
        By law (5 U.S.C. § 13107), these reports may not be used for any commercial purpose other than by news media
        for dissemination to the public, for determining anyone's credit rating, or for soliciting money. Civic Atlas
        shows them free and non-commercially. Itemized figures from the reports are not shown, and won't be until the
        share of scanned filings has been measured by chamber and party.
      </p>

      <h2 id="local-agendas">Orange County agendas and "Your week"</h2>
      <p>
        The Board of Supervisors' agenda is read twice a day from the Clerk of the Board's agenda system.
        Each item is shown as printed, in English: its number, department, description, the districts it
        names, any change the Clerk noted (continued, deleted, revised title) and a link to its staff report
        and documents. Nothing is summarized. "Naming your district" counts items that list your supervisor
        district by number; items for all districts are counted separately.
      </p>
      <p>
        What the Board did comes from the Clerk's summary action minutes of recent regular and special meetings:
        each item, each motion as printed, and the vote lines (Ayes, Noes, Abstained, Absent, Excused) exactly as
        recorded. The supervisors' vote counts add up those lines; a supervisor is counted only where the minutes
        name them, so a motion that lists only part of the Board counts only those named. Each supervisor's card
        shows that supervisor's counts, the items behind every vote other than Aye, and how many motions list
        only part of the Board without naming them. Some actions, often closed-session reports, describe a vote
        in a sentence ("on a vote of 3 to 2, with ... voting yes") instead of vote lines. Those are shown as
        printed and listed on every supervisor's card, but not counted, because counting them would mean
        reading names out of a sentence.
      </p>
      <p>
        "Your week" lists what's coming up for the officials at the address you looked up, using the same
        kinds of items and the same wording for everyone: hearings of the committees your members of Congress
        sit on, the House floor schedule, state and county dates, and city council meetings. It is built from
        district numbers saved on your device or carried in the page's link, never from an address. The
        calendar file is made in your browser.
      </p>

      {/* Shown once accounts are on (src/lib/config.js), so this page describes the live site. */}
      {ACCOUNTS_ENABLED && <>
      <h2 id="accounts">Accounts (optional)</h2>
      <p>
        Everything on this site works without an account. An account lets you keep the officials and bills you save
        on any device and choose which email updates you want. You sign in with a link or code sent to your email
        {AUTH_GOOGLE_ENABLED ? ", or with Google" : ""}; there is no password. Your account page has
        a button to download everything below and a button to delete it.
      </p>
      <p>What an account stores, in the site's Supabase database:</p>
      <ul className="plain">
        <li><strong>Sign-in record:</strong> your email address, when the account was made and when you last signed in. If you
          sign in with Google, also what Google shares for sign-in: your Google account ID, name, email and profile picture link.</li>
        <li><strong>What you save:</strong> the IDs of officials and bills you choose to save and, if you choose, the districts
          from a lookup: the state and district numbers only. Your street address is never stored, with or without an account.</li>
        <li><strong>Email choices:</strong> the weekly votes email, bill updates and election dates (each off until you turn it
          on), the state for election dates, the email language, and a record of each time you turned one on or off and
          where (your account page or an unsubscribe link).</li>
      </ul>
      <p>
        Only you can read or change your saved items and choices; the database refuses everyone else. The site's operator can
        see them in the database's own dashboard, and they are not shared, sold or used for anything other than what you
        chose. While you're signed in, your browser keeps the sign-in session in its local storage; signing out removes it.
        No cookies, ads or tracking come with an account, and visits are counted the same anonymous way as before.
      </p>
      <p>
        No emails are sent yet. When they start, you will get only the ones you turned on, in the language you chose, and each
        will have a link that stops it without signing in. Sign-in emails are sent by Supabase's email service.
      </p>
      <p>
        <strong>Deleting:</strong> "Delete my account" on your account page removes the account and everything saved with it
        from the database at once. Copies can remain in the database's daily backups for up to 7 days, after which they are gone.
        What your browser remembers on its own (your last lookup) stays until you clear it on the home page.
      </p>
      </>}

      <h2>Where the data comes from</h2>
      <ul className="plain">
        <li><strong>Members, terms, committees:</strong> the public-domain congress-legislators dataset.</li>
        <li><strong>Roll-call votes:</strong> the Clerk of the House and Senate.gov, recorded exactly as published.</li>
        <li><strong>Bills, cosponsors, summaries:</strong> GovInfo Bill Status records from the Library of Congress. Summaries are written by the nonpartisan Congressional Research Service.</li>
        <li><strong>Stock trades:</strong> Periodic Transaction Reports from the Clerk of the House and the Senate's electronic financial disclosure system.</li>
        <li><strong>Annual financial disclosures:</strong> the filing index and reports of the Clerk of the House and the Senate's electronic financial disclosure system; links only (<a href="#disclosures">details</a>).</li>
        <li><strong>Campaign finance:</strong> the Federal Election Commission, totals by two-year cycle.</li>
        <li><strong>Approval polls:</strong> each qualifying pollster's own release, entered by hand and checked against it (<a href="#polls">details</a>).</li>
        <li><strong>Electoral votes:</strong> the National Archives; populations from the Census Bureau's 2020 apportionment tables (<a href="#electoral">details</a>).</li>
        <li><strong>Election results:</strong> the FEC's Federal Elections publications of certified results, or the House Clerk's election statistics until the FEC publishes a year (<a href="#election-results">details</a>).</li>
        <li><strong>Your district:</strong> Geocodio, using Census Bureau district boundaries. Your address is used only for the lookup and is never stored by us. When address suggestions are on, what you type in the address box is sent to Google Places to suggest matching addresses.</li>
        <li><strong>Visits:</strong> Cloudflare Web Analytics counts page views and visits without cookies and without collecting personal data, so it can't tell who you are or whether you've visited before.</li>
      </ul>
      <p>
        Data is refreshed automatically every day (campaign finance weekly), and each section of a member
        page shows when it was last updated. Coverage starts with the 118th Congress (January 2023).
      </p>

      <h2 id="corrections">Corrections</h2>
      <p>
        If something here is wrong, it will be corrected and the correction noted in the
        public <Link to="/corrections">corrections log</Link>: the date, what the site showed, what it shows now,
        the official source, and whether the cause was our own code, a dataset we read, or the official record
        itself. Each entry links the change in the site's public code. The log is kept in the site's code
        repository, so it can't be edited without a public record, and it is also published
        as <a href="/data/corrections.json">data</a>. Our corrections to the congress-legislators dataset are
        listed automatically, with whether we've reported them to the dataset and whether the dataset has
        caught up. To report an error, open an issue
        on <a href="https://github.com/christofogis/civic-atlas/issues/new">GitHub</a> or use "Report an error on
        this page" at the bottom of any page.
      </p>
    </main>
  );
}
