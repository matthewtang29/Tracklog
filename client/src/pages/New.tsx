import { useNavigate } from "react-router";
import { createBlend, saveSeat } from "../api.ts";
import { JoinForm } from "../components/JoinForm.tsx";

export function NewPage() {
  const navigate = useNavigate();
  return (
    <main className="narrow">
      <h1>Start a blend</h1>
      <p className="lead">Upload your library and make your duck. Then you’ll get a link so one friend can upload theirs.</p>
      <JoinForm submitLabel="Get my link" startLook={{ body: "cream", head: "mallard", bill: "amber", extra: "none" }}
        onSubmit={async (input) => { const seat = await createBlend(input); saveSeat(seat); void navigate(`/b/${seat.code}`); }} />
    </main>
  );
}
