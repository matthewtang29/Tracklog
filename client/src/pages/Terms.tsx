import { Link } from "react-router";
import { Shore } from "../components/Shore.tsx";

export function TermsPage() {
  return (
    <main><Shore last>
      <div className="prose"><h1>Terms</h1>
        <h2>Using Pondmates</h2>
        <p>Pondmates is a free student project for comparing music with a friend. Upload only your own library, or one you have permission to use.</p>
        <h2>Names on the pond</h2>
        <p>Everyone can see the names on the pond, so a first name or nickname is best. Don’t use one that’s hateful or pretends to be someone else. Pairs that break this can be removed.</p>
        <h2>No promises</h2>
        <p>The site comes as it is. It may be slow, change or go offline, and blends may be lost, so download any playlist you want to keep.</p>
        <h2>Who owns what</h2>
        <p>Your library stays yours, and you can delete it any time. <Link to="/privacy">Privacy</Link> explains what’s saved. Album covers belong to their owners and come from Apple’s catalogue. Pondmates isn’t connected to Apple or Spotify.</p>
      </div>
    </Shore></main>
  );
}
