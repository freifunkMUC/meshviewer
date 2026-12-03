import { describe, expect, it, vi } from "vitest";
import exampleConfig from "../../config.example.json";
import { NodeWarningRule } from "../config_default.js";
import { Node } from "../utils/node.js";
import { nodeWarningRules } from "./nodeWarnings.js";

vi.mock("snabbdom", async () => ({ h: (await import("snabbdom/build/h.js")).h }));

const rule = exampleConfig.nodeWarningRules[0] as NodeWarningRule;
const node = (model: string | undefined, base?: string) =>
  ({ model, firmware: base === undefined ? undefined : { base } }) as Node;
const banner = (value: ReturnType<typeof nodeWarningRules>[number]) => ({
  className: value.data?.props?.className,
  text: (value.children?.[0] as { data?: { props?: { innerHTML?: string } } })?.data?.props?.innerHTML,
});

describe("node warning rules", () => {
  it.each(["Ubiquiti EdgeRouter X", "Ubiquiti EdgeRouter X SFP"])(
    "shows a red migration warning for affected %s devices",
    (model) => {
      expect(nodeWarningRules(node(model, "gluon-v2023.2.5+"), [rule]).map(banner)).toEqual([
        { className: "eol", text: rule.text },
      ]);
    },
  );

  it("does not warn for the known migrated base or an unrelated model", () => {
    expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", "gluon-v2025.1.3+"), [rule])).toEqual([]);
    expect(nodeWarningRules(node("Other Router", "gluon-v2023.2.5+"), [rule])).toEqual([]);
    expect(nodeWarningRules(node(undefined, "gluon-v2023.2.5+"), [rule])).toEqual([]);
  });

  it.each([
    "2014.3",
    "2014.4",
    "2015.1",
    "2016.1",
    "2016.2",
    "2017.1",
    "2018.1",
    "2018.2",
    "2019.1",
    "2020.1",
    "2020.2",
    "2021.1",
    "2022.1",
    "2023.1",
    "2023.2",
  ])("recognizes Gluon %s as affected", (version) => {
    expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", `gluon-v${version}.1+`), [rule]).map(banner)).toEqual([
      { className: "eol", text: rule.text },
    ]);
  });

  it.each(["2025.1", "2026.1"])("recognizes Gluon %s as unaffected", (version) => {
    expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", `gluon-v${version}.4+`), [rule])).toEqual([]);
  });

  it("recognizes versions without a patch number", () => {
    expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", "gluon-v2023.2"), [rule]).map(banner)).toEqual([
      { className: "eol", text: rule.text },
    ]);
    expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", "gluon-v2026.1+"), [rule])).toEqual([]);
  });

  it.each([
    "gluon-v2021.1.2-20-g3181e496+",
    "gluon-v2023.2.4-4-g979e8db+",
    "gluon-v2023.2-663-g8f38662+",
    "gluon-v2023.1-rc1+",
  ])("matches affected major.minor versions in snapshot %s", (base) => {
    expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", base), [rule]).map(banner)).toEqual([
      { className: "eol", text: rule.text },
    ]);
  });

  it.each([
    "gluon-v2025.1.1-21-g987a021+",
    "gluon-v2026.1-rc1+",
    "gluon-v2026.1-rc1-8-g8b81c9b+",
    "gluon-v2026.1-rc1-4-gbfed690+",
    "gluon-v2026.1-rc2-42-g1234567+",
    "gluon-v2023.10.1+",
  ])("does not warn for unlisted major.minor version %s", (base) => {
    expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", base), [rule])).toEqual([]);
  });

  it.each([undefined, "gluon-029ea60+", "OpenWrt 2023.2", "gluon-v2023.x", "gluon-v2023.2invalid"])(
    "shows the unknown warning for firmware %s",
    (base) => {
      expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", base), [rule]).map(banner)).toEqual([
        { className: "deprecated", text: rule.unknownText },
      ]);
    },
  );

  it("shows unknown when the configured version list is missing", () => {
    const invalidRule = { ...rule, affectedVersions: undefined } as unknown as NodeWarningRule;
    expect(nodeWarningRules(node("Ubiquiti EdgeRouter X", "gluon-v2023.2.5+"), [invalidRule]).map(banner)).toEqual([
      { className: "deprecated", text: rule.unknownText },
    ]);
  });

  it("shows all matching rules and supports other firmware prefixes and fields", () => {
    const another: NodeWarningRule = {
      ...rule,
      firmwareField: "release",
      firmwarePrefix: "OpenWrt ",
      affectedVersions: ["23.5"],
      severity: "warning",
      text: "Other warning",
    };
    const device = {
      ...node("Ubiquiti EdgeRouter X", "gluon-v2023.2.5+"),
      firmware: { base: "gluon-v2023.2.5+", release: "OpenWrt 23.5.1" },
    };
    expect(nodeWarningRules(device, [rule, another]).map(banner)).toEqual([
      { className: "eol", text: rule.text },
      { className: "deprecated", text: "Other warning" },
    ]);
  });
});
