// THE STORE ROOM: shelving, lockers, cases and a pallet. (A room's file: README.md.)

export function furnish({ P, on, N, W, S, E }) {
  return [
    P('labShelf', 9.4, 6.77, N, 'three'), P('labShelf', 12.3, 9.23, S, 'three'), P('pallet', 12.4, 7.0, N, 'boxes'), P('crate', 13.0, 8.2, E, 'large'), P('cabinet', 6.42, 8.6, W, 'double'), P('cabinet', 6.42, 7.35, W, 'double'),
    P('crate', 7.8, 9.3, N, 'small'), on(1.1, 'crate', 13.0, 8.2, N, 'small'),
  ];
}
