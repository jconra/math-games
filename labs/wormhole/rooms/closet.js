// THE CLOSET: a shelf, lockers, two cases. (A room's file: README.md.)

export function furnish({ P, on, N, W, E, BOX }) {
  return [
    P('labShelf', 4.2, 6.77, N, 'three'), P('cabinet', 2.42, 7.85, W, 'double'), P('cabinet', 2.42, 9.1, W, 'double'), P('cabinet', 5.58, 7.85, E, 'double'), P('crate', 5.2, 9.0, E, 'small'), on(BOX, 'crate', 5.2, 9.0, N, 'small'),
  ];
}
export const shell = { floor: () => 'tread' };
