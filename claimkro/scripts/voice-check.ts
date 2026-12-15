import { parseQuantity, isConfirmation } from '../src/lib/voice/quantity';
const cases = ['उन्नीस किलो आटा', 'सवा दो किलो', 'डेढ़ किलो चावल', 'पौने तीन लीटर', 'दो सौ पचास ग्राम चीनी', 'पाँच पैकेट बिस्किट'];
for (const c of cases) console.log(c, '=>', JSON.stringify(parseQuantity(c)));
