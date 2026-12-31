import { StrictMode, Suspense, lazy as lazyReact } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home.jsx";
import Layout from "./components/Layout.jsx";
import { LangProvider } from "./lib/i18n.jsx";
import "@fontsource/public-sans/400.css";
import "@fontsource/public-sans/500.css";
import "@fontsource/public-sans/600.css";
import "@fontsource/public-sans/700.css";
import "./styles.css";
import { memberPage } from "./lib/memberPage.js";
import { loadBill } from "./lib/billPage.js";

// On a member or bill page, start fetching its data now, while the page's own code is still downloading.
{
  const m = /^\/member\/([A-Z]\d{6})\/?$/.exec(window.location.pathname);
  if (m) memberPage(m[1]).catch(() => {});
  // Same for a bill page (the type and number as the page reads them from its URL).
  const b = /^\/bill\/(\d+)\/([a-z]+)\/(\d+)\/?$/i.exec(window.location.pathname);
  if (b && ["hr", "s", "hres", "sres", "hjres", "sjres", "hconres", "sconres"].includes(b[2].toLowerCase()) && Number(b[3]) > 0) {
    loadBill(Number(b[1]), b[2].toLowerCase(), Number(b[3])).catch(() => {});
  }
}

// Each page loads its own code when first visited, so phones download less up front. If a
// page's code can't be fetched (usually because a new version was just deployed), reload once
// to pick up the new version instead of showing a broken page.
const lazy = (load) => lazyReact(() => load().catch((err) => {
  const key = "civic-atlas:reloaded";
  if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, "1"); window.location.reload(); return new Promise(() => {}); }
  throw err;
}).then((m) => { sessionStorage.removeItem("civic-atlas:reloaded"); return m; }));
const Member = lazy(() => import("./pages/Member.jsx"));
const Bill = lazy(() => import("./pages/Bill.jsx"));
const MemberCongress = lazy(() => import("./pages/MemberCongress.jsx"));
const MemberVotes = lazy(() => import("./pages/MemberVotes.jsx"));
const Vote = lazy(() => import("./pages/Vote.jsx"));
const VoteRedirect = lazy(() => import("./pages/Vote.jsx").then((m) => ({ default: m.VoteRedirect })));
const Votes = lazy(() => import("./pages/Votes.jsx"));
const MemberBill = lazy(() => import("./pages/MemberBill.jsx"));
const Methods = lazy(() => import("./pages/Methods.jsx"));
const Status = lazy(() => import("./pages/Status.jsx"));
const YourWeek = lazy(() => import("./pages/YourWeek.jsx"));
const Search = lazy(() => import("./pages/Search.jsx"));
const Members = lazy(() => import("./pages/Members.jsx"));
const Bills = lazy(() => import("./pages/Bills.jsx"));
const Compare = lazy(() => import("./pages/Compare.jsx"));
const Committees = lazy(() => import("./pages/Committees.jsx"));
const Committee = lazy(() => import("./pages/Committee.jsx"));
const Week = lazy(() => import("./pages/Week.jsx"));
const WeeklyBill = lazy(() => import("./pages/WeeklyBill.jsx"));
const Issues = lazy(() => import("./pages/Issues.jsx"));
const Glossary = lazy(() => import("./pages/Glossary.jsx"));
const Quiz = lazy(() => import("./pages/Quiz.jsx"));
const Topics = lazy(() => import("./pages/Topics.jsx"));
const Topic = lazy(() => import("./pages/Topic.jsx"));
const Elections = lazy(() => import("./pages/Elections.jsx"));
const UpForElection = lazy(() => import("./pages/UpForElection.jsx"));
const MyBallot = lazy(() => import("./pages/MyBallot.jsx"));
// The style sheet page is for development only; production builds leave it out.
const StyleTest = import.meta.env.DEV ? lazy(() => import("./pages/StyleTest.jsx")) : null;
const Corrections = lazy(() => import("./pages/Corrections.jsx"));
const Nominations = lazy(() => import("./pages/Nominations.jsx"));
const Trades = lazy(() => import("./pages/Trades.jsx"));
const Leadership = lazy(() => import("./pages/Leadership.jsx"));
const Approval = lazy(() => import("./pages/Approval.jsx"));
const ExplainStory = lazy(() => import("./pages/ExplainStory.jsx"));
const Hearing = lazy(() => import("./pages/Hearing.jsx"));
const Hearings = lazy(() => import("./pages/Hearings.jsx"));
const Government = lazy(() => import("./pages/Government.jsx"));
const WhoDoesWhat = lazy(() => import("./pages/WhoDoesWhat.jsx"));
const MyGovernment = lazy(() => import("./pages/MyGovernment.jsx"));
const Constitution = lazy(() => import("./pages/Constitution.jsx"));
const Court = lazy(() => import("./pages/Court.jsx"));
const CourtCase = lazy(() => import("./pages/CourtCase.jsx"));
const CourtJustice = lazy(() => import("./pages/CourtJustice.jsx"));
const Learn = lazy(() => import("./pages/Learn.jsx"));
const LearnTopic = lazy(() => import("./pages/LearnTopic.jsx"));
const Budget = lazy(() => import("./pages/Budget.jsx"));
const Money = lazy(() => import("./pages/Money.jsx"));
const MoneyCompare = lazy(() => import("./pages/MoneyCompare.jsx"));
const Measures = lazy(() => import("./pages/Measures.jsx"));
const CaNewLaws = lazy(() => import("./pages/CaNewLaws.jsx"));
const Congress = lazy(() => import("./pages/Congress.jsx"));
const NewCongress = lazy(() => import("./pages/NewCongress.jsx"));
const MissedVotes = lazy(() => import("./pages/MissedVotes.jsx"));
const StateHub = lazy(() => import("./pages/StateHub.jsx"));
const StatesIndex = lazy(() => import("./pages/StateHub.jsx").then((m) => ({ default: m.StatesIndex })));
const FirstTimeVoter = lazy(() => import("./pages/FirstTimeVoter.jsx"));
const Officials = lazy(() => import("./pages/Officials.jsx"));
const County = lazy(() => import("./pages/County.jsx"));
const StatePerson = lazy(() => import("./pages/StatePerson.jsx"));
const EmbedMember = lazy(() => import("./pages/EmbedMember.jsx"));
const MapPage = lazy(() => import("./pages/MapPage.jsx"));
const ElectoralCollege = lazy(() => import("./pages/ElectoralCollege.jsx"));
const Account = lazy(() => import("./pages/Account.jsx"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe.jsx"));
const NotFound = lazy(() => import("./pages/NotFound.jsx"));

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <LangProvider>
    <BrowserRouter>
      <Routes>
        {/* Embeds render without the site header and footer. */}
        <Route path="/embed/member/:id" element={<Suspense fallback={null}><EmbedMember /></Suspense>} />
        <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/members" element={<Members />} />
        <Route path="/bills" element={<Bills />} />
        <Route path="/compare" element={<Compare />} />
        <Route path="/week" element={<Week />} />
        <Route path="/bill-of-the-week" element={<WeeklyBill />} />
        <Route path="/bill-of-the-week/:congress/:type/:number" element={<WeeklyBill />} />
        <Route path="/glossary" element={<Glossary />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/topics" element={<Topics />} />
        <Route path="/topic/:slug" element={<Topic />} />
        <Route path="/issues" element={<Issues />} />
        <Route path="/elections" element={<Elections />} />
        <Route path="/on-the-ballot" element={<UpForElection />} />
        <Route path="/my-ballot" element={<MyBallot />} />
        {StyleTest && <Route path="/style-test" element={<StyleTest />} />}
        <Route path="/corrections" element={<Corrections />} />
        <Route path="/nominations" element={<Nominations />} />
        <Route path="/leadership" element={<Leadership />} />
        <Route path="/approval" element={<Approval />} />
        <Route path="/trades" element={<Trades />} />
        <Route path="/story" element={<ExplainStory />} />
        <Route path="/hearing/:id" element={<Hearing />} />
        <Route path="/hearings" element={<Hearings />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/electoral-college" element={<ElectoralCollege />} />
        <Route path="/government" element={<Government />} />
        <Route path="/who-does-what" element={<WhoDoesWhat />} />
        <Route path="/my-government" element={<MyGovernment />} />
        <Route path="/constitution" element={<Constitution />} />
        <Route path="/court" element={<Court />} />
        <Route path="/court/justice/:key" element={<CourtJustice />} />
        <Route path="/court/:term/:docket" element={<CourtCase />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/learn/:slug" element={<LearnTopic />} />
        <Route path="/budget" element={<Budget />} />
        <Route path="/money" element={<Money />} />
        <Route path="/money/compare" element={<MoneyCompare />} />
        <Route path="/measures" element={<Measures />} />
        <Route path="/state/ca/new-laws" element={<CaNewLaws />} />
        <Route path="/states" element={<StatesIndex />} />
        <Route path="/congress/:n" element={<Congress />} />
        <Route path="/new-congress" element={<NewCongress />} />
        <Route path="/missed-votes" element={<MissedVotes />} />
        <Route path="/state/:st" element={<StateHub />} />
        <Route path="/first-time-voter" element={<FirstTimeVoter />} />
        <Route path="/officials" element={<Officials />} />
        <Route path="/local/:id" element={<County />} />
        <Route path="/state/person/:id" element={<StatePerson />} />
        <Route path="/committees" element={<Committees />} />
        <Route path="/committee/:id" element={<Committee />} />
        <Route path="/member/:bioguide" element={<Member />} />
        <Route path="/member/:bioguide/congress/:n" element={<MemberCongress />} />
        <Route path="/member/:bioguide/votes" element={<MemberVotes />} />
        <Route path="/member/:bioguide/bill/:congress/:type/:number" element={<MemberBill />} />
        <Route path="/vote/:chamber/:congress/:session/:roll" element={<Vote />} />
        <Route path="/vote/:id" element={<VoteRedirect />} />
        <Route path="/votes" element={<Votes />} />
        <Route path="/bill/:congress/:type/:number" element={<Bill />} />
        <Route path="/methods" element={<Methods />} />
        <Route path="/status" element={<Status />} />
        <Route path="/your-week" element={<YourWeek />} />
        <Route path="/account" element={<Account />} />
        <Route path="/unsubscribe" element={<Unsubscribe />} />
        <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </LangProvider>
  </StrictMode>
);

// Installable app: register the service worker in production builds only.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
