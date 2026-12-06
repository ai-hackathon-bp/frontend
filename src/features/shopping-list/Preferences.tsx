import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { MapPin, LocateFixed, ArrowLeft, Check } from "lucide-react";
import { api } from "../../api/client";
import type { Comparison, Store } from "../../types";
import { ErrorState, Loading, PageTitle } from "../../components/ui";
import { DEFAULT_LOCATION } from "../../config/searchDefaults";
export interface SearchPreferences {
  latitude: number;
  longitude: number;
  radius: number;
  locationLabel: string;
  chains: string[];
  ranking: "price" | "match" | "nearest" | "balance";
}
export const defaults: SearchPreferences = {
  ...DEFAULT_LOCATION,
  locationLabel: "Budapest",
  chains: [],
  ranking: "balance",
};
export default function Preferences() {
  const { id } = useParams();
  const nav = useNavigate();
  const q = useQuery({
    queryKey: ["search-preferences", id],
    queryFn: () =>
      api<Partial<SearchPreferences>>("/shopping-lists/" + id + "/preferences"),
  });
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  return (
    <Editor
      id={id!}
      initial={q.data || {}}
      onNext={() => nav("/shopping/" + id + "/searching")}
    />
  );
}
function Editor({
  id,
  initial,
  onNext,
}: {
  id: string;
  initial: Partial<SearchPreferences>;
  onNext: () => void;
}) {
  const qc = useQueryClient();
  const [value, setValue] = useState<SearchPreferences>({
    ...defaults,
    ...initial,
  });
  const [all, setAll] = useState(
    !initial.locationLabel || !initial.chains?.length,
  );
  const [manual, setManual] = useState(false),
    [address, setAddress] = useState(""),
    [locating, setLocating] = useState(false),
    [error, setError] = useState<unknown>(null);
  const stores = useQuery({
    queryKey: ["nearby-chains", value.latitude, value.longitude, value.radius],
    queryFn: () =>
      api<Store[]>(
        `/stores/nearby?latitude=${value.latitude}&longitude=${value.longitude}&radius=${value.radius}`,
      ),
  });
  const chains = [...new Set(stores.data?.map((s) => s.chain) || [])].sort();
  const save = useMutation({
    mutationFn: () =>
      api("/shopping-lists/" + id + "/preferences", "PUT", {
        ...value,
        chains: all ? [] : value.chains,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["search-preferences", id] });
      onNext();
    },
  });
  const locate = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError(
        new Error(
          "This browser cannot locate you. Choose a demo area or enter coordinates.",
        ),
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setValue({
          ...value,
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          locationLabel: "Your current location",
        });
        setLocating(false);
      },
      (e) => {
        setLocating(false);
        setError(
          new Error(
            e.code === 1
              ? "Location permission was denied. You can choose a location below."
              : e.code === 3
                ? "Location took too long. Try again or choose a location below."
                : "We could not find your location. Choose an area below.",
          ),
        );
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  };
  return (
    <div className="narrow">
      <Link className="back-link" to={"/shopping/" + id + "/review"}>
        <ArrowLeft size={18} />
        Your basket
      </Link>
      <p className="journey-step">02 / YOUR NEIGHBOURHOOD</p>
      <PageTitle title="Where would you like to shop?">
        Tell us how far you're willing to go and we'll find the best options.
      </PageTitle>
      <section className="preference-section">
        <h2>Your location</h2>
        <p className="location-label">
          <MapPin size={20} />
          {value.locationLabel}
        </p>
        <button
          className="button secondary wide"
          disabled={locating}
          onClick={locate}
        >
          <LocateFixed size={18} />
          {locating ? "Finding your location…" : "Use my location"}
        </button>
        <button className="text-link" onClick={() => setManual(!manual)}>
          Enter an address
        </button>
        {manual && (
          <div className="manual-location">
            <label>
              Choose a Budapest demo area
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Search: Parliament, Keleti, city centre"
              />
            </label>
            <p className="fine">
              Demo address lookup. For any other address, enter its map
              coordinates below.
            </p>
            {[
              {
                name: "Budapest city centre",
                latitude: DEFAULT_LOCATION.latitude,
                longitude: DEFAULT_LOCATION.longitude,
              },
              {
                name: "Budapest Parliament",
                latitude: 47.507,
                longitude: 19.045,
              },
              {
                name: "Budapest Keleti station",
                latitude: 47.5003,
                longitude: 19.0837,
              },
            ]
              .filter((a) =>
                a.name.toLowerCase().includes(address.toLowerCase()),
              )
              .map((a) => (
                <button
                  className="history-row"
                  key={a.name}
                  onClick={() => {
                    setValue({
                      ...value,
                      ...a,
                      locationLabel: a.name + " · demo location",
                    });
                    setManual(false);
                  }}
                >
                  {a.name}
                </button>
              ))}
            <div className="form-grid">
              <label>
                Latitude
                <input
                  type="number"
                  min="-90"
                  max="90"
                  step="any"
                  value={value.latitude}
                  onChange={(e) =>
                    setValue({
                      ...value,
                      latitude: Number(e.target.value),
                      locationLabel: "Manually entered coordinates",
                    })
                  }
                />
              </label>
              <label>
                Longitude
                <input
                  type="number"
                  min="-180"
                  max="180"
                  step="any"
                  value={value.longitude}
                  onChange={(e) =>
                    setValue({
                      ...value,
                      longitude: Number(e.target.value),
                      locationLabel: "Manually entered coordinates",
                    })
                  }
                />
              </label>
            </div>
          </div>
        )}
      </section>
      <section className="preference-section">
        <div className="section-heading">
          <h2>How far would you go?</h2>
          <strong>{value.radius < 1 ? "500 m" : value.radius + " km"}</strong>
        </div>
        <input
          aria-label="Search radius"
          type="range"
          min="0"
          max="5"
          step="1"
          value={[0.5, 1, 2, 3, 5, 10].indexOf(value.radius)}
          onChange={(e) =>
            setValue({
              ...value,
              radius: [0.5, 1, 2, 3, 5, 10][Number(e.target.value)],
            })
          }
        />
        <div className="range-labels">
          <span>500 m</span>
          <span>10 km</span>
        </div>
        <p className="fine">
          Straight-line distance. Actual routes may be longer.
        </p>
      </section>
      <section className="preference-section">
        <h2>Which stores should we compare?</h2>
        <p className="fine">
          All nearby stores are included unless you choose otherwise.
        </p>
        <div className="filter-chips">
          <button
            className={"filter-chip " + (all ? "selected" : "")}
            aria-pressed={all}
            onClick={() => {
              setAll(true);
              setValue({ ...value, chains: [] });
            }}
          >
            <Check size={16} />
            All stores
          </button>
          {chains.map((chain) => (
            <button
              className={
                "filter-chip " +
                (all || value.chains.includes(chain) ? "selected" : "")
              }
              aria-pressed={all || value.chains.includes(chain)}
              key={chain}
              onClick={() => {
                const current = all ? chains : value.chains;
                setAll(false);
                setValue({
                  ...value,
                  chains: current.includes(chain)
                    ? current.filter((c) => c !== chain)
                    : [...current, chain],
                });
              }}
            >
              {chain}
            </button>
          ))}
        </div>
        {stores.isPending && (
          <p className="fine">Finding nearby store brands…</p>
        )}
        {stores.error && (
          <ErrorState
            error={
              new Error(
                "Couldn't load nearby stores. Try again or change your location.",
              )
            }
            retry={() => stores.refetch()}
          />
        )}
      </section>
      <section className="preference-section">
        <h2>What matters most?</h2>
        <div className="segmented">
          {(["match", "price", "balance", "nearest"] as const).map((r, i) => (
            <button
              key={r}
              className={value.ranking === r ? "selected" : ""}
              aria-pressed={value.ranking === r}
              onClick={() => setValue({ ...value, ranking: r })}
            >
              {["Best match", "Best price", "Best balance", "Closest"][i]}
            </button>
          ))}
        </div>
        <p className="fine">
          Balance considers your preferences (40%), price (35%), distance (15%) and reliability (10%). Complete baskets always
          come first.
        </p>
      </section>
      {(error || save.error) && <ErrorState error={error || save.error} />}
      <div className="sticky-actions">
        <p>
          Within {value.radius} km ·{" "}
          {all ? "All stores" : value.chains.length + " store brands"}
        </p>
        <button
          className="button"
          disabled={
            save.isPending ||
            (!all && !value.chains.length) ||
            !Number.isFinite(value.latitude) ||
            !Number.isFinite(value.longitude) ||
            Math.abs(value.latitude) > 90 ||
            Math.abs(value.longitude) > 180
          }
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : "Find the best prices"}
        </button>
      </div>
    </div>
  );
}
export function Searching() {
  const { id } = useParams();
  const nav = useNavigate(),
    qc = useQueryClient();
  const started = useRef(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let active = true;
    (async () => {
      try {
        const prefs = await api<SearchPreferences>(
          "/shopping-lists/" + id + "/preferences",
        );
        const c = await api<Comparison>(
          "/shopping-lists/" + id + "/compare",
          "POST",
          prefs,
        );
        qc.setQueryData(["comparison", String(c.id)], c);
        qc.setQueryData(["comparison", "list-" + id], c);
        if (active) nav("/shopping/" + id + "/results", { replace: true });
      } catch (e) {
        if (active) setError(e);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, nav, qc]);
  return (
    <div className="narrow searching">
      <div className="search-orbit">
        <MapPin size={38} />
      </div>
      <h1>Finding your best basket</h1>
      <p className="muted">
        We're comparing nearby stores to help you spend less.
      </p>
      {error ? (
        <ErrorState
          error={
            new Error(
              "Couldn't compare stores. Return to your preferences and try again.",
            )
          }
        />
      ) : (
        <div role="status">
          <div className="scan-progress" />
          <p>Checking prices and basket coverage…</p>
        </div>
      )}
      <p className="fine">Comparing prices and clearly marked estimates</p>
      <Link
        className="button secondary"
        to={"/shopping/" + id + "/preferences"}
      >
        Back to preferences
      </Link>
    </div>
  );
}
