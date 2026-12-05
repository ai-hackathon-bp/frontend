import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { Loading, ErrorState, PageTitle, Empty } from "../components/ui";
export default function History() {
  const sessions = useQuery({
    queryKey: ["sessions"],
    queryFn: () =>
      api<{ id: number; storeName: string; status: string }[]>(
        "/shopping-sessions",
      ),
  });
  const q = useQuery({
    queryKey: ["lists"],
    queryFn: () =>
      api<{ id: number; title: string; status: string }[]>("/shopping-lists"),
  });
  return (
    <div className="narrow">
      <PageTitle title="Your shopping lists">
        Pick up where you left off.
      </PageTitle>
      {!!sessions.data?.length && (
        <section>
          <h2>Recent shopping trips</h2>
          {sessions.data.map((s) => (
            <Link
              className="history-row"
              key={s.id}
              to={"/shopping/session/" + s.id}
            >
              <strong>{s.storeName}</strong>
              <span>
                {s.status === "ACTIVE"
                  ? "Continue shopping →"
                  : "View checklist →"}
              </span>
            </Link>
          ))}
        </section>
      )}
      <h2>Your lists</h2>
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : q.data?.length ? (
        q.data.map((l) => (
          <Link
            className="history-row"
            to={"/shopping/" + l.id + "/review"}
            key={l.id}
          >
            <strong>{l.title}</strong>
            <span>Open basket →</span>
          </Link>
        ))
      ) : (
        <Empty title="Your next shop starts here">
          <Link className="button" to="/">
            New shopping list
          </Link>
        </Empty>
      )}
    </div>
  );
}
