import type { Metadata } from "next";
import { countedResults, finalSlots, scoring } from "../../lib/season";

export const metadata: Metadata = {
  title: "Rules | Baby Cup",
  description: "Bracket rules for Baby Cup: double-elimination qualifiers and a single-elimination, best-of-three championship.",
};

const category = "https://www.speedrun.com/lswce";
const code = "https://www.speedrun.com/lswce/resources/98nbp";

export default function RulesPage() {
  return (
    <main className="wrap section rules-page">
      <h1>Rules</h1>
      <p className="section-copy">
        Solo NoCut + NoShips, Any%, on <a href={category}>LEGO Star Wars: The Video Game Category Extensions</a>.
        Download the <a href={code}>Nocuts Noships Gecko code</a>.
      </p>
      <div className="rules">
        <section className="panel">
          <h2>Category</h2>
          <ul>
            <li>Finish Episodes I, II, and III. One player. Any number of controllers is fine.</li>
            <li>Use the latest Nocuts Noships code. It skips cutscenes and vehicle levels, and it makes the Jedi Battle and Count Dooku consistent. L+R+Z+Start exits to the title screen.</li>
            <li>Play each run straight through. Saving and quitting to split it up is not allowed. Codes in the diner are not allowed. The debug menu may not be used to change gameplay.</li>
          </ul>
        </section>
        <section className="panel">
          <h2>Timing</h2>
          <ul>
            <li>Real time. It starts when you select New Game, and it ends when you lose control of your character in Episode III.</li>
            <li>The timer does not pause. A reset is allowed, and the clock keeps running.</li>
          </ul>
        </section>
        <section className="panel">
          <h2>Setups</h2>
          <ul>
            <li>GameCube disc, Wii backwards compatibility, Nintendont, Swiss, and USB loaders are allowed. Unlock Read Speeds is allowed.</li>
            <li>Dolphin 5.0 or later is allowed. CPU Clock Override stays at 100%. Emulate Disc Speed is not required.</li>
          </ul>
        </section>
        <section className="panel rules-matches">
          <h2>Matches</h2>
          <ul>
            <li>Every tournament is a bracket on this site. Qualifiers are double elimination. The championship is single elimination.</li>
            <li>Qualifier matches are one run, except the winners final, losers final, and grand final, which are best of three. A grand-final reset is one run. Every championship match is best of three.</li>
            <li>Ready up in the race room. Once both players are ready, a 10-second countdown begins and both clocks start together. Select Finish to stop your clock, then review and confirm your time. The bracket advances once both finish times are confirmed. The faster run wins, and equal times require a replay. In a best-of-three match, the first player to win two runs wins the match, and both players ready up again between runs. You can forfeit the run once your opponent has finished faster than your current time.</li>
            <li>In a qualifier, one loss drops you to the losers bracket. A second loss eliminates you. You keep playing until then, so a tournament is several matches. Your next match waits until you are done with the previous one.</li>
            <li>In the qualifier grand final, a loss for the player from the losers bracket ends the tournament. A loss for the undefeated player means both players have one loss, so they play one more run to decide it.</li>
            <li>In the championship, one series loss eliminates you. The winner of the final is the Baby Cup champion.</li>
            <li>Players eliminated in the same round share that place. Season points are based on final placement.</li>
            <li>Missing your match forfeits it. A setup failure before New Game can be restarted once, if the organizer agrees. After New Game, that run counts.</li>
            <li>Breaking a category rule loses the match. A disqualification from the tournament scores 0 and is ignored when placements are compared.</li>
            <li>No callouts and no backseating during a match.</li>
            <li>Keep video and game audio of each match. A live stream covers this. A local recording covers it if the stream drops. A highlight does not.</li>
            <li>Play under one name all season. That name stays on one entry, so renaming it does not split your points.</li>
          </ul>
        </section>
        <section className="panel rules-season">
          <h2>Season</h2>
          <ul>
            <li>Your best {countedResults} qualifier placements count. The top {finalSlots} are invited to the May championship. The championship does not award more season points.</li>
            {scoring.map(({ label, points }) => (
              <li key={label}>{label} scores {points}.</li>
            ))}
            <li>17th and below scores 0.</li>
            <li>Ties break by best placement, then second best, then third. If players are still tied on the last spots in the top {finalSlots}, they play for the spots still open. Two players and one spot is one match. Anything else is single elimination until those spots are filled. Each of those matches is still one run.</li>
            <li>If an invited player declines, the next player is invited. If several players share that next place, they play for the open seat the same way.</li>
          </ul>
        </section>
        <p className="rules-joke"><img src="/lsw/anakin-boy.png" alt="" width={28} height={28} />Wobbling is banned.</p>
      </div>
    </main>
  );
}
