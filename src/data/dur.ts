// Minutes as people say them: "45 хв", "2 год", "6 год 30 хв".
export const dur = (m: number) => (m < 120 ? `${m} хв` : `${Math.floor(m / 60)} год${m % 60 ? ` ${m % 60} хв` : ''}`);
