// Verzonnen quest in de vorm van een quick guide op de wiki
const a = (t, x = t) => `<a href="/w/${t.replace(/ /g, '_')}" title="${t}">${x}</a>`;
const chat = (...l) => `<span class="chat-options">(<i title="Chat options">C</i> ${l.map(([k, t]) => `<span class="chat-options-underline" title="${t}">${k}</span>`).join('•')})</span><span class="js-tooltip-wrapper">dubbel</span>`;
const list = (...l) => `<div class="lighttable checklist"><ul>${l.map((x) => `<li>${x}</li>`).join('')}</ul></div>`;
const h2 = (t) => `<div class="mw-heading mw-heading2"><h2>${t}</h2></div>`;
export const QUICK = `<div class="mw-parser-output">${h2('Overview')}
<table class="questdetails"><tbody><tr><th>Start point</th><td>Talk to ${a('Old Bramble')}.</td></tr><tr><th>Requirements</th><td><ul><li><span class="scp" data-skill="Agility" data-level="10">10</span> ${a('Agility')}</li></ul></td></tr>
<tr><th>Required items</th><td>${list('Rope', '10 coins')}</td></tr><tr><th>Combat</th><td><ul><li>${a('Den mother')} (level 40)</li></ul></td></tr></tbody></table>
${h2('Setting out')}${list(`Talk to ${a('Old Bramble')} on the <span class="floornumber"><span class="floornumber-gb">ground floor</span><span class="floornumber-us">1st floor</span></span> of the mill. ${chat(['2', 'Need a hand?'], ['✓', '[Accept Quest]'])}`, `Talk to ${a('St. Osric')}. He gives you a ${a('Lantern', 'lantern')}.`)}
${h2('The den')}<div class="seealso"><b>Needed</b>: ${a('Lantern', 'lantern')}. Recommended: food</div>${list('Enter the den. Beware of the poison on the floor.', `Kill the ${a('Den mother')}.<ul><li>She is slow.</li></ul>`, 'Return to Bramble.', 'Quest complete!')}
${h2('Rewards')}<ul><li>1,000 ${a('Agility')} experience</li><li>A mill key</li></ul><p>Music unlocked:</p><ul><li>Den song</li></ul>
${h2('Required for completing')}<ul><li>${a('The Second Tale')}</li></ul></div>`;
