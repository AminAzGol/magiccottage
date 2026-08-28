const H_NODES = [
  { cls: "frame-node--h1", view: "0 0 64 64", g: "translate(32 37) rotate(90)", href: "#orn-spray-leaf" },
  { cls: "frame-node--h2", view: "0 0 64 64", g: "translate(32 44) rotate(90) scale(1 -1)", href: "#orn-spray-berry" },
  { cls: "frame-node--h3", view: "0 0 80 64", g: "translate(40 48) rotate(90)", href: "#orn-spray-bloom" },
  { cls: "frame-node--h4", view: "0 0 64 64", g: "translate(32 44) rotate(90)", href: "#orn-spray-berry" },
  { cls: "frame-node--h5", view: "0 0 64 64", g: "translate(32 37) rotate(90) scale(1 -1)", href: "#orn-spray-leaf" },
] as const;

const V_NODES = [
  { cls: "frame-node--v1", view: "0 0 64 64", g: "translate(41 32) rotate(-16)", href: "#orn-spray-leaf" },
  { cls: "frame-node--v2", view: "0 0 64 64", g: "translate(46 32)", href: "#orn-spray-berry" },
  { cls: "frame-node--v3", view: "0 0 64 64", g: "translate(41 32) rotate(16) scale(1 -1)", href: "#orn-spray-leaf" },
  { cls: "frame-node--v4", view: "0 0 64 64", g: "translate(36 32)", href: "#orn-spray-leaf" },
  { cls: "frame-node--v5", view: "0 0 64 64", g: "translate(41 32) rotate(-16) scale(1 -1)", href: "#orn-spray-berry" },
  { cls: "frame-node--v6", view: "0 0 64 80", g: "translate(46 40)", href: "#orn-spray-bloom" },
  { cls: "frame-node--v7", view: "0 0 64 64", g: "translate(41 32) rotate(16)", href: "#orn-spray-berry" },
  { cls: "frame-node--v8", view: "0 0 64 64", g: "translate(36 32) scale(1 -1)", href: "#orn-spray-leaf" },
  { cls: "frame-node--v9", view: "0 0 64 64", g: "translate(41 32) rotate(-16)", href: "#orn-spray-leaf" },
  { cls: "frame-node--v10", view: "0 0 64 64", g: "translate(46 32) scale(1 -1)", href: "#orn-spray-berry" },
  { cls: "frame-node--v11", view: "0 0 64 64", g: "translate(41 32) rotate(16) scale(1 -1)", href: "#orn-spray-leaf" },
] as const;

function Edge({
  side,
  vine,
  nodes,
}: {
  side: "top" | "bottom" | "left" | "right";
  vine: "h" | "v";
  nodes: typeof H_NODES | typeof V_NODES;
}) {
  return (
    <div className={`frame-edge frame-edge--${side}`}>
      <svg
        className="frame-vine"
        viewBox={vine === "h" ? "0 0 170 64" : "0 0 64 440"}
        preserveAspectRatio="none"
      >
        <use href={vine === "h" ? "#orn-vine-h" : "#orn-vine-v"} />
      </svg>
      {nodes.map((node) => (
        <svg key={node.cls} className={`frame-piece frame-node ${node.cls}`} viewBox={node.view}>
          <g transform={node.g}>
            <use href={node.href} />
          </g>
        </svg>
      ))}
    </div>
  );
}

export function BotanicalFrame() {
  return (
    <div className="botanical-frame" aria-hidden="true">
      <span className="frame-rule frame-rule--top" />
      <span className="frame-rule frame-rule--bottom" />
      <span className="frame-rule frame-rule--left" />
      <span className="frame-rule frame-rule--right" />
      {(["tl", "tr", "bl", "br"] as const).map((corner) => (
        <svg key={corner} className={`frame-piece frame-corner frame-corner--${corner}`} viewBox="0 0 120 120">
          <use href="#orn-corner" />
        </svg>
      ))}
      <Edge side="top" vine="h" nodes={H_NODES} />
      <Edge side="bottom" vine="h" nodes={H_NODES} />
      <Edge side="left" vine="v" nodes={V_NODES} />
      <Edge side="right" vine="v" nodes={V_NODES} />
    </div>
  );
}
