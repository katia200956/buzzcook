// Front panels of the drawers and door bins, cut from each fridge photo with see-through alpha.
// They are drawn over the products so food sits inside the drawers and bins, not on top of them.
type Box = [number, number, number, number];
export const FRONTS: Record<string, { img: number; box: Box }[]> = {
  classic: [
    { img: require('../../assets/fridge/front/classic_crisper.webp'), box: [120,  556,  436,  121] as Box },
    { img: require('../../assets/fridge/front/classic_fz1.webp'), box: [118,  821,  438,  51] as Box },
    { img: require('../../assets/fridge/front/classic_fz2.webp'), box: [118,  973,  438,  42] as Box },
    { img: require('../../assets/fridge/front/classic_bin1.webp'), box: [570,  196,  200,  56] as Box },
    { img: require('../../assets/fridge/front/classic_bin2.webp'), box: [570,  440,  200,  60] as Box },
    { img: require('../../assets/fridge/front/classic_bin3.webp'), box: [570,  586,  200,  72] as Box },
  ],
  french: [
    { img: require('../../assets/fridge/front/french_crisper.webp'), box: [348,  556,  436,  121] as Box },
    { img: require('../../assets/fridge/front/french_fz1.webp'), box: [346,  821,  438,  51] as Box },
    { img: require('../../assets/fridge/front/french_fz2.webp'), box: [346,  973,  438,  42] as Box },
    { img: require('../../assets/fridge/front/french_bin1.webp'), box: [798,  196,  200,  56] as Box },
    { img: require('../../assets/fridge/front/french_bin2.webp'), box: [798,  440,  200,  60] as Box },
    { img: require('../../assets/fridge/front/french_bin3.webp'), box: [798,  586,  200,  72] as Box },
  ],
  side: [
    { img: require('../../assets/fridge/front/side_crisper.webp'), box: [639,  556,  270,  121] as Box },
    { img: require('../../assets/fridge/front/side_bin1.webp'), box: [916,  196,  200,  56] as Box },
    { img: require('../../assets/fridge/front/side_bin2.webp'), box: [916,  440,  200,  60] as Box },
    { img: require('../../assets/fridge/front/side_bin3.webp'), box: [916,  586,  200,  72] as Box },
  ],
};
