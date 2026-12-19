// The motorway's shape: s is metres along the road, x and y are where its centre line is.
// Plain functions, so they can be tested without a browser.

/** sideways position of the centre line: long, sweeping curves */
export const roadX = (s) => 60 * Math.sin(s * 0.0017) + 24 * Math.sin(s * 0.0043 + 1.3);
/** height of the road: gentle rises and dips */
export const roadY = (s) => 4 * Math.sin(s * 0.0011) + 1.5 * Math.sin(s * 0.0031 + 0.7);
/** how fast the centre line moves sideways per metre: the road's heading */
export const roadSlope = (s) => 60 * 0.0017 * Math.cos(s * 0.0017) + 24 * 0.0043 * Math.cos(s * 0.0043 + 1.3);

/** UK motorway: you drive on the left. Lane centres to the left of the central barrier (negative = left):
 *  lane 0 is the slow lane next to the verge, lane 2 the overtaking lane next to the barrier. */
export const LANES = [-10.6, -6.6, -3.0];
/** the other carriageway, traffic coming towards you */
export const ONCOMING = [3.0, 6.6, 10.6];
