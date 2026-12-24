// Timeline a rami: il tronco verde attraversa la pagina, ricerca e progetti se ne staccano.
export type Lane = 'w' | 'r' | 'p';
export interface Cell { node: Lane | null; lines: { lane: Lane; from: boolean; to: boolean; joins: boolean }[] }

export function rail(nodes: (Lane | null)[]) {
  const first = (lane: Lane) => nodes.indexOf(lane);
  const last = (lane: Lane) => nodes.lastIndexOf(lane);
  const nextTrunk = (row: number) => nodes.findIndex((lane, i) => i > row && lane === 'w');
  // Un ramo nasce dal nodo del tronco che lo segue; la ricerca rientra anche in cima.
  const spans = (['w', 'r', 'p'] as const).filter((lane) => first(lane) >= 0).map((lane) => ({
    lane,
    start: first(lane),
    end: lane === 'w' ? last(lane) : nextTrunk(last(lane)),
  }));

  const cells = nodes.map((node, row): Cell => ({
    node,
    lines: spans.filter(({ start, end }) => row >= start && row <= end).map(({ lane, start, end }) => ({
      lane,
      from: row === start,
      to: row === end,
      joins: (lane !== 'w' && row === end) || (lane === 'r' && row === start),
    })),
  }));

  let row = 0;
  return {
    next(): Cell {
      const cell = cells[row++];
      if (!cell) throw new Error('La pagina ha più righe della timeline');
      return cell;
    },
  };
}
