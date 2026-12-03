import type {PrizeCategory} from "./full-ticket-checker";
export function prizeAmount(category: PrizeCategory):string{return ({FIRST_PRIZE:"6,000,000 THB",NEAR_FIRST_PRIZE:"100,000 THB",SECOND_PRIZE:"200,000 THB",THIRD_PRIZE:"80,000 THB",FOURTH_PRIZE:"40,000 THB",FIFTH_PRIZE:"20,000 THB",FRONT_3:"4,000 THB",LAST_3:"4,000 THB",LAST_2:"2,000 THB"})[category]}
