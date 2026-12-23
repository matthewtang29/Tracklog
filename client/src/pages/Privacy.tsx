import { Shore } from "../components/Shore.tsx";

export function PrivacyPage() {
  return (
    <main><Shore last>
      <div className="prose"><h1>Privacy</h1>
        <h2>What’s saved</h2>
        <p>Your duck, the name you typed, which music app you use, and your library: each song’s title, artist, album and genre, with your plays, skips, listening time, favourites and the day you last played it. The file is read on your device and isn’t sent, so anything else in it (such as payment details in a Spotify download) never leaves.</p>
        <h2>Who sees it</h2>
        <p>The public pond shows both names, both ducks, your score and the record, and only if you both agreed. Anyone with your blend’s link can also see the full comparison, including your top songs and most skipped, so share it with care.</p>
        <h2>Album covers</h2>
        <p>The name of the record you share is looked up in Apple’s iTunes Search, and covers load from Apple.</p>
        <h2>Deleting it</h2>
        <p>Open your blend in the browser you made it with and choose “Delete this blend”. That removes your names, ducks and libraries for both people. There are no accounts and no tracking.</p>
      </div>
    </Shore></main>
  );
}
