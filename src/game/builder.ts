import { Color, Glyph } from "../core/charset";
import { B, BUILDINGS } from "./buildings";
import { ConstructionSite, type CellPos } from "./construction-site";
import type { Placement } from "./placement";
import type { Player } from "./units";
import { registerSty } from "./sty";
import { Wonder } from "./wonder";
import type { World } from "./world";

/** Einstellungen, die den Bau beeinflussen. */
export interface BuilderOptions {
  /** Geheimer "1998-Modus": Spieler 2 baut sein Haus fast umsonst. */
  cheat1998: boolean;
}

/**
 * Baut Gebäude: Fundament abstecken, Baustelle abbrechen, Gebäude fertigstellen.
 *
 * Ablauf: build() steckt ein eingezäuntes Fundament ab. Das Material wird dort
 * einzeln abgeliefert (Actions.act). Sobald alles da ist, ruft Actions finish()
 * auf, und das Fundament verwandelt sich in das fertige Gebäude.
 */
export class Builder {
  constructor(
    private readonly world: World,
    private readonly placement: Placement,
    private readonly options: BuilderOptions,
  ) {}

  /** Bautaste gedrückt: Fundament abstecken. Dieselbe Taste nochmals bricht den Bau ab. */
  build(player: Player, building: number): void {
    const { world } = this;
    const spec = BUILDINGS[building];
    const { row, col } = player;

    if (player.site) {
      if (player.site.building === building) this.cancel(player);
      else world.sound.beep(100);
      return;
    }
    if (building === B.WONDER && world.wonderOf(player)) return world.sound.beep(100);
    if (!this.placement.fits(building, row, col)) return world.sound.beep(100, 0.3);

    const cheap = this.options.cheat1998 && player.index === 1 && building === B.HOUSE;
    const { area } = spec;
    const plot = {
      top: row + area.top,
      bottom: row + area.bottom,
      left: col + area.left,
      right: col + area.right,
    };

    // Fundamentzellen von unten nach oben, links nach rechts
    const cells: CellPos[] = [];
    for (let y = plot.bottom; y >= plot.top; y--) {
      for (let x = plot.left; x <= plot.right; x++) cells.push([y, x]);
    }
    // Zaun aus echten Zeichen: Ecken "+", Kanten "-" und "|", innen leeres Gras
    const edges = (y: number, x: number): number =>
      Number(y === plot.top || y === plot.bottom) + Number(x === plot.left || x === plot.right);
    for (const [y, x] of cells) {
      const e = edges(y, x);
      const horizontal = y === plot.top || y === plot.bottom;
      const ch = e === 2 ? Glyph.FENCE_CORNER : e === 0 ? Glyph.SPACE : horizontal ? Glyph.FENCE_H : Glyph.FENCE_V;
      world.screen.put(y, x, ch, Color.WHITE, Color.GREEN);
      world.screen.lock(y, x);
    }
    // Material füllt zuerst das Innere, danach die Kanten und zuletzt die Ecken
    cells.sort((a, b) => edges(...a) - edges(...b));

    world.plots.push(plot);
    if (building === B.CASTLE) player.castle = true;
    player.site = new ConstructionSite(building, row - 1, col, cells, plot, {
      Holz: cheap ? 1 : spec.wood,
      Stein: cheap ? 1 : spec.stone,
      Eisen: spec.iron,
    });
    world.sound.beep(200, 0.4);
  }

  /** Bricht die Baustelle ab. Das gelieferte Material liegt danach wieder zum Aufheben da. */
  cancel(player: Player): void {
    const site = player.site;
    if (!site) return;
    const { world } = this;
    site.cells.forEach(([y, x], i) => {
      if (i < site.delivered.length) world.putItem(y, x, site.delivered[i]);
      else world.screen.grass(y, x);
    });
    world.plots.splice(world.plots.indexOf(site.plot), 1);
    player.site = null;
    world.sound.beep(150, 0.3);
  }

  /** Alles Material ist da: das Fundament wird zum fertigen Gebäude. */
  finish(player: Player): void {
    const site = player.site;
    if (!site) return;
    const { world } = this;
    const spec = BUILDINGS[site.building];
    const baseRow = site.row + 1; // Zeile des Bauherrn beim Abstecken
    player.site = null;

    for (const [y, x] of site.cells) world.screen.grass(y, x);
    for (const [dr, dc, text, fg, bg] of spec.parts) {
      world.screen.text(baseRow + dr, site.col + dc, text, fg === "owner" ? player.color : fg, bg);
    }
    if (spec.door) world.screen.put(site.row, site.col, spec.door.charCodeAt(0), Color.BLACK, Color.BLACK);
    else for (const offset of spec.gates ?? [0]) world.screen.put(site.row, site.col + offset, Glyph.GATE, player.color, Color.GREEN);

    if (site.building === B.FORESTER) player.forests++;
    if (site.building === B.STY) registerSty(world, site.row, site.col);
    if (site.building === B.WONDER) {
      const gates = (spec.gates ?? [0]).map((offset) => ({ row: site.row, col: site.col + offset }));
      const wonder = new Wonder(player, gates, site.row, site.col);
      wonder.paint(world.screen);
      world.wonders.push(wonder);
    }
    for (let i = 0; i < 8; i++) world.sound.beep(3000, 0.04, i * 0.15);
  }
}
