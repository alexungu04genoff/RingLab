import type { Build } from "../../shared/types";
import { CollectionArtwork as Artwork } from "../collection/CollectionArtwork";
import { RecommendedMapList } from "../maps/MapRecommendations";
import { gadgetPlateStatus } from "./buildForm";

export function BuildSetup({ build }: { build: Build }) {
  const plateStatus = gadgetPlateStatus(build.gadgets);
  return (
    <>
      <section className="panel" id="build-setup">
        <h2>The setup</h2>
        <p className="prose">
          {build.description || "The author has not added a description."}
        </p>
      </section>
      <section className="panel">
        <div className="gadget-heading">
          <h2>
            Gadgets <span className="muted">· {build.gadgets.length}</span>
          </h2>
          <div className="gadget-status">
            <span
              className={`gadget-plate-status ${plateStatus.valid ? "valid" : "invalid"}`}
              aria-label={`Gadget Plate status: ${plateStatus.summary}`}
            >
              {plateStatus.valid
                ? `Valid · ${plateStatus.totalCost} / 6 slots`
                : plateStatus.summary.replace("Gadget Plate · ", "")}
            </span>
            <button className="gadget-info" type="button" aria-label="About Gadget Plate validation">
              <span aria-hidden="true">i</span>
              <span role="tooltip">Gadget Plate capacity is validated using current catalog costs. Other gadget compatibility rules are not modeled.</span>
            </button>
          </div>
        </div>
        {build.gadgets.length ? (
          <ol className="detail-gadgets">
            {build.gadgets.map((g, i) => (
              <li key={`${g.id}-${i}`}>
                <Artwork item={g} compact />
                <div className="gadget-copy">
                  <strong>{g.name}</strong>
                  <span className="gadget-cost">{g.slotCost === null
                    ? "Cost unknown"
                    : `${g.slotCost} ${g.slotCost === 1 ? "slot" : "slots"}`}</span>
                  {g.description && <p>{g.description}</p>}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">No gadgets selected.</p>
        )}
      </section>
      <section className="panel" aria-label="Recommended maps">
        <h2>Recommended maps</h2>
        <RecommendedMapList recommendations={build.mapRecommendations} />
      </section>
    </>
  );
}
